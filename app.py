import os
import sqlite3
from flask import Flask, jsonify, render_template, request, redirect, url_for
from flask_cors import CORS

conn = sqlite3.connect('account.db', check_same_thread=False)

cursol = conn.cursor()
app = Flask(__name__, instance_relative_config=True)
CORS(app)

@app.route('/')
def hello():
    cursol.execute('SELECT * FROM user')
    rows = cursol.fetchall()
    colums = ["id","name","icon","balance"]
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

    cursol.execute("SELECT 1 FROM user WHERE id = ?", (to_id,))
    if cursol.fetchone() is None:
        return jsonify({"error": "recipient was not found"}), 400

    with conn:
        cursol.execute(
            "UPDATE user SET balance = balance - ? "
            "WHERE id = ? AND balance >= ?",
            (amount, 10001, amount),
        )
        if cursol.rowcount != 1:
            conn.rollback()
            return jsonify({"error": "送金元の残高が不足しています。"}), 400

        cursol.execute(
            "UPDATE user SET balance = balance + ? "
            "WHERE id = ? AND balance <= ?",
            (amount, to_id, 9223372036854775807 - amount),
        )
        if cursol.rowcount != 1:
            conn.rollback()
            return jsonify({"error": "受取先の残高を更新できません。"}), 400

        cursol.execute(
            "INSERT INTO deal_history(from_id, to_id, date, amount, message) "
            "VALUES (?, ?, date('now'), ?, ?)",
            (10001, to_id, amount, message),
        )
    return jsonify({"message": "ok"})


if __name__ == '__main__':
    app.run(debug=True)