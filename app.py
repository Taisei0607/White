import os
import sqlite3
from datetime import datetime
from flask import Flask, g, jsonify, render_template, request, redirect, url_for
from flask_cors import CORS

# app.py と同じフォルダの account.db を使う(起動時のカレントディレクトリに依存しない)
DB_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'account.db')


def init_db():
    """起動時に必要なテーブル・列を用意する"""
    conn = sqlite3.connect(DB_PATH)
    try:
        conn.execute('''
            CREATE TABLE IF NOT EXISTS payment_request(
                request_id INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
                from_id INTEGER NOT NULL,
                amount INTEGER NOT NULL,
                message TEXT NOT NULL DEFAULT '',
                created_at TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'unpaid',
                paid_by INTEGER,
                paid_at TEXT,
                cleared_at TEXT,
                FOREIGN KEY(from_id) REFERENCES user(id),
                FOREIGN KEY(paid_by) REFERENCES user(id)
            )
        ''')
        # 既に作成済みのテーブルに列が無ければ追加する
        existing_columns = {row[1] for row in conn.execute('PRAGMA table_info(payment_request)')}
        for column_def in (
            "status TEXT NOT NULL DEFAULT 'unpaid'",
            "paid_by INTEGER",
            "paid_at TEXT",
            "cleared_at TEXT",
        ):
            if column_def.split()[0] not in existing_columns:
                conn.execute(f'ALTER TABLE payment_request ADD COLUMN {column_def}')
        conn.commit()
    finally:
        conn.close()


def get_db():
    """リクエストごとに 1 つの DB 接続を返す。
    1 つのカーソルを全リクエストで共有すると、同時アクセス時に
    'Recursive use of cursors not allowed' になるため、接続は共有しない。"""
    if 'db' not in g:
        g.db = sqlite3.connect(DB_PATH)
    return g.db


init_db()
app = Flask(__name__, instance_relative_config=True)
CORS(app)


@app.teardown_appcontext
def close_db(exception):
    db = g.pop('db', None)
    if db is not None:
        db.close()


@app.route('/')
def hello():
    conn = get_db()
    rows = conn.execute('SELECT id, name, icon, balance FROM user').fetchall()
    colums = ["id", "name", "icon", "balance"]
    records = [dict(zip(colums, row)) for row in rows]
    return records


@app.route('/add_send', methods=['POST'])
def add_send():
    payload = request.get_json(silent=True)
    amount = payload.get('amount') if isinstance(payload, dict) else None
    to_id = payload.get('to_id') if isinstance(payload, dict) else None
    message = payload.get('message', '') if isinstance(payload, dict) else None
    if type(amount) is not int or amount <= 0 or amount > 9223372036854775807:
        return jsonify({"error": "amount must be a positive integer"}), 400
    if type(to_id) is not int or to_id <= 0:
        return jsonify({"error": "to_id must be a positive integer"}), 400
    if not isinstance(message, str):
        return jsonify({"error": "message must be a string"}), 400

    conn = get_db()
    cur = conn.cursor()
    cur.execute("SELECT 1 FROM user WHERE id = ?", (to_id,))
    if cur.fetchone() is None:
        return jsonify({"error": "recipient was not found"}), 400

    with conn:
        cur.execute(
            "UPDATE user SET balance = balance - ? "
            "WHERE id = ? AND balance >= ?",
            (amount, 10001, amount),
        )
        if cur.rowcount != 1:
            conn.rollback()
            return jsonify({"error": "送金元の残高が不足しています。"}), 400

        cur.execute(
            "UPDATE user SET balance = balance + ? "
            "WHERE id = ? AND balance <= ?",
            (amount, to_id, 9223372036854775807 - amount),
        )
        if cur.rowcount != 1:
            conn.rollback()
            return jsonify({"error": "受取先の残高を更新できません。"}), 400

        cur.execute(
            "INSERT INTO deal_history(from_id, to_id, date, amount, message) "
            "VALUES (?, ?, date('now'), ?, ?)",
            (10001, to_id, amount, message),
        )
    return jsonify({"message": "ok"})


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

    conn = get_db()
    with conn:
        cur = conn.execute(
            'INSERT INTO payment_request(from_id, amount, message, created_at) VALUES (?, ?, ?, ?)',
            (from_id, amount, message, datetime.now().isoformat(timespec='seconds'))
        )
        request_id = cur.lastrowid
    return {"request_id": request_id}, 201


# 発行した請求リンクの一覧を取得する(支払った人の情報付き、新しい順)
@app.route('/requests', methods=['GET'])
def list_requests():
    try:
        from_id = int(request.args.get('from_id'))
    except (TypeError, ValueError):
        return {"error": "from_id は整数で指定してください。"}, 400
    status = request.args.get('status')
    if status not in (None, '', 'unpaid', 'paid'):
        return {"error": "status は unpaid か paid を指定してください。"}, 400

    sql = """
        SELECT r.request_id, r.amount, r.message, r.created_at, r.status,
               r.paid_by, p.name, p.icon, r.paid_at
        FROM payment_request r
        LEFT JOIN user p ON p.id = r.paid_by
        WHERE r.from_id = ? AND r.cleared_at IS NULL
    """
    params = [from_id]
    if status:
        sql += ' AND r.status = ?'
        params.append(status)
    sql += ' ORDER BY r.created_at DESC, r.request_id DESC'

    conn = get_db()
    rows = conn.execute(sql, params).fetchall()
    colums = ["request_id", "amount", "message", "created_at", "status",
              "paid_by", "paid_by_name", "paid_by_icon", "paid_at"]
    return [dict(zip(colums, row)) for row in rows]


# 支払い済みの請求を一覧から消す(記録は残し、cleared_at を付けて非表示にする)
@app.route('/request/<int:request_id>/clear', methods=['POST'])
def clear_request(request_id):
    conn = get_db()
    row = conn.execute(
        'SELECT status, cleared_at FROM payment_request WHERE request_id = ?',
        (request_id,)
    ).fetchone()
    if row is None:
        return {"error": "請求が見つかりません。"}, 404
    status, cleared_at = row
    if status != 'paid':
        return {"error": "支払い済みの請求のみクリアできます。"}, 400
    if cleared_at:
        return {"request_id": request_id, "cleared_at": cleared_at}
    now = datetime.now().isoformat(timespec='seconds')
    with conn:
        conn.execute(
            'UPDATE payment_request SET cleared_at = ? WHERE request_id = ?',
            (now, request_id)
        )
    return {"request_id": request_id, "cleared_at": now}


# 支払い済みの請求をまとめてクリアする
@app.route('/requests/clear', methods=['POST'])
def clear_paid_requests():
    data = request.get_json(silent=True) or {}
    try:
        from_id = int(data.get('from_id'))
    except (TypeError, ValueError):
        return {"error": "from_id は整数で指定してください。"}, 400
    now = datetime.now().isoformat(timespec='seconds')
    conn = get_db()
    with conn:
        cur = conn.execute(
            "UPDATE payment_request SET cleared_at = ? "
            "WHERE from_id = ? AND status = 'paid' AND cleared_at IS NULL",
            (now, from_id)
        )
        cleared = cur.rowcount
    return {"cleared": cleared}


# 請求リンクの内容を取得する
@app.route('/request/<int:request_id>', methods=['GET'])
def get_request(request_id):
    conn = get_db()
    row = conn.execute(
        """
        SELECT r.request_id, r.from_id, u.name, u.icon, r.amount, r.message, r.created_at,
               r.status, r.paid_by, r.paid_at
        FROM payment_request r
        JOIN user u ON u.id = r.from_id
        WHERE r.request_id = ?
        """,
        (request_id,)
    ).fetchone()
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

    conn = get_db()
    req = conn.execute(
        'SELECT from_id, amount, message, status FROM payment_request WHERE request_id = ?',
        (request_id,)
    ).fetchone()
    if req is None:
        return {"error": "請求が見つかりません。"}, 404
    from_id, amount, message, status = req
    if status == 'paid':
        return {"error": "この請求はすでに支払い済みです。"}, 409
    if payer_id == from_id:
        return {"error": "自分自身の請求には支払えません。"}, 400

    payer = conn.execute('SELECT balance FROM user WHERE id = ?', (payer_id,)).fetchone()
    if payer is None:
        return {"error": "支払うユーザーが見つかりません。"}, 404
    if payer[0] < amount:
        return {"error": "残高が不足しています。"}, 400

    now = datetime.now().isoformat(timespec='seconds')
    # with conn: で囲むと、途中で例外が出た場合は自動でロールバックされる
    with conn:
        conn.execute('UPDATE user SET balance = balance - ? WHERE id = ?', (amount, payer_id))
        conn.execute('UPDATE user SET balance = balance + ? WHERE id = ?', (amount, from_id))
        conn.execute(
            'INSERT INTO deal_history(from_id, to_id, date, amount, message) VALUES (?, ?, ?, ?, ?)',
            (payer_id, from_id, now, amount, message)
        )
        conn.execute(
            "UPDATE payment_request SET status = 'paid', paid_by = ?, paid_at = ? WHERE request_id = ?",
            (payer_id, now, request_id)
        )

    payer_balance = conn.execute('SELECT balance FROM user WHERE id = ?', (payer_id,)).fetchone()[0]
    return {
        "request_id": request_id,
        "status": "paid",
        "paid_by": payer_id,
        "paid_at": now,
        "amount": amount,
        "payer_balance": payer_balance,
    }


if __name__ == '__main__':
    app.run(debug=True)
