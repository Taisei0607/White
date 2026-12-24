import os
import sqlite3
from datetime import datetime
from flask import Flask, render_template, request, redirect, url_for
from flask_cors import CORS

conn = sqlite3.connect('account.db', check_same_thread=False)

cursol = conn.cursor()
cursol.execute('''
    CREATE TABLE IF NOT EXISTS payment_request(
        request_id INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
        from_id INTEGER NOT NULL,
        amount INTEGER NOT NULL,
        message TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'unpaid',
        paid_by INTEGER,
        paid_at TEXT,
        FOREIGN KEY(from_id) REFERENCES user(id),
        FOREIGN KEY(paid_by) REFERENCES user(id)
    )
''')
# 既に作成済みのテーブルに列が無ければ追加する
existing_columns = {row[1] for row in cursol.execute('PRAGMA table_info(payment_request)')}
for column_def in (
    "status TEXT NOT NULL DEFAULT 'unpaid'",
    "paid_by INTEGER",
    "paid_at TEXT",
):
    if column_def.split()[0] not in existing_columns:
        cursol.execute(f'ALTER TABLE payment_request ADD COLUMN {column_def}')
conn.commit()
app = Flask(__name__, instance_relative_config=True)
CORS(app)

@app.route('/')
def hello():
    cursol.execute('SELECT id, name, icon, balance FROM user')
    rows = cursol.fetchall()
    colums = ["id","name","icon","balance"]
    records = [dict(zip(colums, row)) for row in rows]
    return records



@app.route('/add_send', methods=['GET', 'POST'])
def add_send():
    cursol.execute('SELECT * FROM deal_history')
    rows = cursol.fetchall()
    print(rows)
    cursol.execute('INSERT INTO deal_history(from_id, to_id, date, amount, message) VALUES (10001, 10002, 2023-01-01, 2000, "test")')
    conn.commit()
    return "ok"
    
    # if request.method == 'GET':
    #     return render_template('personal.html')
    # if request.method == 'POST':
    #     employee = Employee(
    #         from_id='Tanaka',
    #         to_id="aaa@aa.com",
    #         date="2023-01-01",
    #         amount="2000",
    #         message="test"
    #     )
    #     db.session.add(employee)
    #     db.session.commit()
    #     return redirect(url_for('index'))


# 請求リンクを作成する
@app.route('/request', methods=['POST'])
def create_request():
    data = request.get_json(silent=True) or {}
    try:
        from_id = int(data.get('from_id'))
        amount = int(data.get('amount'))
    except (TypeError, ValueError):
        return {"error": "from_id と amount は整数で指定してください。"}, 400
    if amount <= 0:
        return {"error": "請求金額は 1 円以上で指定してください。"}, 400
    message = str(data.get('message') or '').strip()
    if len(message) > 200:
        return {"error": "メッセージは 200 文字以内で入力してください。"}, 400

    cursol.execute(
        'INSERT INTO payment_request(from_id, amount, message, created_at) VALUES (?, ?, ?, ?)',
        (from_id, amount, message, datetime.now().isoformat(timespec='seconds'))
    )
    conn.commit()
    return {"request_id": cursol.lastrowid}, 201


# 請求リンクの内容を取得する
@app.route('/request/<int:request_id>', methods=['GET'])
def get_request(request_id):
    cursol.execute(
        """
        SELECT r.request_id, r.from_id, u.name, u.icon, r.amount, r.message, r.created_at,
               r.status, r.paid_by, r.paid_at
        FROM payment_request r
        JOIN user u ON u.id = r.from_id
        WHERE r.request_id = ?
        """,
        (request_id,)
    )
    row = cursol.fetchone()
    if row is None:
        return {"error": "請求が見つかりません。"}, 404
    colums = ["request_id", "from_id", "name", "icon", "amount", "message", "created_at",
              "status", "paid_by", "paid_at"]
    return dict(zip(colums, row))


# 請求リンクに対して支払う(残高・取引履歴・請求ステータスを更新する)
@app.route('/request/<int:request_id>/pay', methods=['POST'])
def pay_request(request_id):
    data = request.get_json(silent=True) or {}
    try:
        payer_id = int(data.get('payer_id'))
    except (TypeError, ValueError):
        return {"error": "payer_id は整数で指定してください。"}, 400

    cursol.execute(
        'SELECT from_id, amount, message, status FROM payment_request WHERE request_id = ?',
        (request_id,)
    )
    req = cursol.fetchone()
    if req is None:
        return {"error": "請求が見つかりません。"}, 404
    from_id, amount, message, status = req
    if status == 'paid':
        return {"error": "この請求はすでに支払い済みです。"}, 409
    if payer_id == from_id:
        return {"error": "自分自身の請求には支払えません。"}, 400

    cursol.execute('SELECT balance FROM user WHERE id = ?', (payer_id,))
    payer = cursol.fetchone()
    if payer is None:
        return {"error": "支払うユーザーが見つかりません。"}, 404
    if payer[0] < amount:
        return {"error": "残高が不足しています。"}, 400

    now = datetime.now().isoformat(timespec='seconds')
    try:
        cursol.execute('BEGIN')
        cursol.execute('UPDATE user SET balance = balance - ? WHERE id = ?', (amount, payer_id))
        cursol.execute('UPDATE user SET balance = balance + ? WHERE id = ?', (amount, from_id))
        cursol.execute(
            'INSERT INTO deal_history(from_id, to_id, date, amount, message) VALUES (?, ?, ?, ?, ?)',
            (payer_id, from_id, now, amount, message)
        )
        cursol.execute(
            "UPDATE payment_request SET status = 'paid', paid_by = ?, paid_at = ? WHERE request_id = ?",
            (payer_id, now, request_id)
        )
        conn.commit()
    except Exception:
        conn.rollback()
        raise

    cursol.execute('SELECT balance FROM user WHERE id = ?', (payer_id,))
    return {
        "request_id": request_id,
        "status": "paid",
        "paid_by": payer_id,
        "paid_at": now,
        "amount": amount,
        "payer_balance": cursol.fetchone()[0],
    }


if __name__ == '__main__':
    app.run(debug=True)