import os
import sqlite3
from flask import Flask, render_template, request, redirect, url_for
from flask_cors import CORS

conn = sqlite3.connect('account.db', check_same_thread=False)

cursol = conn.cursor()
cursol.execute('SELECT * FROM user')
rows = cursol.fetchall()
app = Flask(__name__, instance_relative_config=True)
CORS(app)

@app.route('/')
def hello():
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


if __name__ == '__main__':
    app.run(debug=True)