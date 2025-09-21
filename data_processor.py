import sqlite3

def calculate_ratings():
    """Calculate average ratings for all services"""
    conn = sqlite3.connect('database.db')
    cursor = conn.cursor()
    
    cursor.execute("""
        SELECT service_id, AVG(rating), COUNT(*) 
        FROM reviews 
        GROUP BY service_id
    """)
    
    ratings = cursor.fetchall()
    
    for service_id, avg_rating, count in ratings:
        cursor.execute(
            "UPDATE services SET avg_rating = ?, review_count = ? WHERE id = ?",
            (avg_rating, count, service_id)
        )
        print(f"Updated service {service_id}: rating={avg_rating}, count={count}")
    
    conn.commit()
    conn.close()

if __name__ == "__main__":
    print("Processing data...")
    calculate_ratings()
    print("Data processing complete!")