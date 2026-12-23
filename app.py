import os
import sqlite3
from flask import Flask
from flask_cors import CORS


conn = sqlite3.connect('account.db')

cursol = conn.cursor()
cursol.execute('SELECT * FROM user')
rows = cursol.fetchall()
app = Flask(__name__, instance_relative_config=True)
CORS(app)

@app.route('/')
def hello():
    colums = ["id","name","icon","balance"]
    records = [dict(zip(colums, row)) for row in rows]



    # return 'Hello, Flask!'
    # for row in rows:

    
    return records    



if __name__ == '__main__':
    app.run(debug=True)