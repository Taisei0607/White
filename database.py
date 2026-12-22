import sqlite3

conn = sqlite3.connect('account.db')

cursol = conn.cursor()

cursol.execute('SELECT * FROM user')
rows = cursol.fetchall()
for row in rows:
    print(row)