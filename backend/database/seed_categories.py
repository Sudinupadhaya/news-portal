from database.migrate import migrate

# Kept for the old setup instructions; migrate() also adds the categories.
migrate()
print("News categories inserted successfully!")
