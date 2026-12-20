from database.connection import get_db_connection

conn = get_db_connection()
cur = conn.cursor()

cur.execute("""
    SELECT table_name
    FROM information_schema.tables
    WHERE table_schema = 'public'
    ORDER BY table_name
""")

print("DATABASE TABLES:")
for row in cur.fetchall():
    print("-", row[0])

cur.close()
conn.close()
