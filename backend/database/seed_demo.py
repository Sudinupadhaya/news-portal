"""Create a separate demo database filled with sample stories.

The real database is never touched: everything goes into DEMO_DB, which is
rebuilt on every run.
"""

import json
import os
from datetime import datetime, timedelta, timezone

from database.connection import get_db_connection
from database.migrate import migrate

DEMO_DB = "ai_news_demo"

# Public-domain and CC0 photos from Wikimedia Commons.
COMMONS = "https://thumb.wikimedia.org/wikipedia/commons/thumb/"
PHOTOS = {
    "काठमाडौंमा चिसो": "9/99/Nepal_-_Kathmandu.jpg/960px-Nepal_-_Kathmandu.jpg",
    "मध्यपहाडी लोकमार्ग": "7/7f/Nepal_-_Angare.jpg/960px-Nepal_-_Angare.jpg",
    "पर्यटन व्यवसायी": "3/37/Misha_Arobelidze_on_the_world%27s_highest_mountain_range_-_The_Himalayas%2C_Nepal_2017.jpg/960px-Misha_Arobelidze_on_the_world%27s_highest_mountain_range_-_The_Himalayas%2C_Nepal_2017.jpg",
    "हिउँदे तरकारी": "4/46/20191212_Luang_Prabang_vegetable_market-1.jpg/960px-20191212_Luang_Prabang_vegetable_market-1.jpg",
    "सामुदायिक वन": "a/a7/2137Grasslands%2C_trees%2C_paddy_vegetable_fields.jpg/960px-2137Grasslands%2C_trees%2C_paddy_vegetable_fields.jpg",
    "अन्तर्राष्ट्रिय मेला": "7/75/Expo_2010_Nepal_Pavilion.jpg/960px-Expo_2010_Nepal_Pavilion.jpg",
    "कृषक पाठशाला": "4/4c/Bartlett_-_Extension_Meeting_-_Nepal_2002.jpg/960px-Bartlett_-_Extension_Meeting_-_Nepal_2002.jpg",
    "निकुञ्जमा वन्यजन्तु": "9/98/Nepal_and_west_Papua_%2845710655915%29.jpg/960px-Nepal_and_west_Papua_%2845710655915%29.jpg",
    "हिउँदे पदयात्रा": "b/b9/Nepal_and_west_Papua_%2839660311073%29.jpg/960px-Nepal_and_west_Papua_%2839660311073%29.jpg",
}

STORIES = [
    ("politics", "संसद्को हिउँदे अधिवेशन सुरु, शिक्षा विधेयक पहिलो प्राथमिकतामा"),
    ("national", "काठमाडौंमा चिसो बढ्यो, बिहान कुहिरोले यातायात प्रभावित"),
    ("business", "साना व्यवसायीका लागि सहुलियत ऋणको नयाँ कार्यविधि"),
    ("sports", "राष्ट्रिय क्रिकेट टोलीको बन्द प्रशिक्षण पोखरामा"),
    ("technology", "सरकारी सेवा एउटै एपमा ल्याउने तयारी"),
    ("health", "जाडोमा श्वासप्रश्वासका बिरामी बढे, चिकित्सकको सुझाव"),
    ("international", "हिमाली मुलुकहरूको जलवायु बैठकमा साझा प्रस्ताव"),
    ("entertainment", "काठमाडौंमा नेपाली चलचित्र महोत्सव, ४२ फिल्म छनोट"),
    ("education", "माध्यमिक तहको परीक्षा तालिका सार्वजनिक"),
    ("science", "हिमताल अध्ययनका लागि वैज्ञानिकको टोली सोलुखुम्बुमा"),
    ("politics", "स्थानीय तहको बजेट कार्यान्वयनबारे समितिमा छलफल"),
    ("national", "मध्यपहाडी लोकमार्गको स्तरोन्नति अन्तिम चरणमा"),
    ("business", "अलैंचीको निर्यात बढ्यो, किसान उत्साहित"),
    ("sports", "महिला फुटबल लिगको नयाँ सिजन माघमा"),
    ("technology", "ग्रामीण विद्यालयमा इन्टरनेट पुर्‍याउने परियोजना"),
    ("health", "दुर्गम जिल्लामा टेलिमेडिसिन सेवा विस्तार"),
    ("international", "दक्षिण एसियाली युवा सम्मेलन सम्पन्न"),
    ("entertainment", "लोकगीतको डिजिटल सङ्ग्रह सार्वजनिक"),
    ("education", "प्राविधिक शिक्षामा भर्ना बढ्दो"),
    ("science", "नेपाली विद्यार्थीले बनाए सस्तो मौसम मापन यन्त्र"),
    ("politics", "निर्वाचन आचारसंहिताको मस्यौदामाथि सुझाव सङ्कलन"),
    ("national", "सामुदायिक वनमा आगलागी रोक्न निगरानी टोली"),
    ("business", "पर्यटन व्यवसायीद्वारा हिउँदे प्याकेज घोषणा"),
    ("sports", "सगरमाथा म्याराथनको दर्ता खुला"),
    ("business", "हिउँदे तरकारी बजारमा आउन थाल्यो, मूल्य घट्ने आशा"),
    ("international", "अन्तर्राष्ट्रिय मेलामा नेपाली काष्ठकलाको प्रदर्शनी"),
    ("education", "गाउँमै कृषक पाठशाला, किसानलाई नयाँ प्रविधिको तालिम"),
    ("science", "निकुञ्जमा वन्यजन्तु गणनाको तयारी सुरु"),
    ("sports", "हिउँदे पदयात्रा प्रतियोगिताको मार्ग सार्वजनिक"),
    ("technology", "नेपाली भाषाको निःशुल्क युनिकोड फन्ट सार्वजनिक"),
    ("politics", "प्रदेश सभामा स्थानीय भाषासम्बन्धी प्रस्ताव दर्ता"),
    ("entertainment", "मैथिली नाटक महोत्सव जनकपुरमा"),
    ("health", "विद्यालयमा आँखा जाँच शिविर सञ्चालन"),
]

# (category, headline, status, reasons shown to the editor)
HELD = [
    ("health", "नयाँ खोप अभियानबारे एक अनलाइनको दाबी", "needs_confirmation",
     ["संवेदनशील विषय: दोस्रो स्वतन्त्र स्रोतको पुष्टि चाहिन्छ।"]),
    ("business", "पर्यटक आगमन बढेको विवरण", "draft", ["स्रोतमा नभेटिएका अङ्क: 45000"]),
    ("national", "भाइरल पोस्टमा आधारित अपुष्ट खबर", "fact_check_failed",
     ["समाचार सामाजिक सञ्जालको पोस्टमा मात्र आधारित छ।", "आधिकारिक पुष्टि भेटिएन।"]),
]

SUMMARY = "यो डिजाइन देखाउन राखिएको नमुना समाचार हो, वास्तविक घटना होइन। AI ले तयार पारेको सारांश यहाँ दुई–तीन वाक्यमा देखिन्छ।"
CONTENT = """यो नमुना पाठ हो। वास्तविक साइटमा यहाँ RSS स्रोतका तथ्यमा आधारित छोटो समाचार देखिन्छ।

हरेक समाचार प्रकाशन हुनुअघि मूल स्रोतको विवरणसँग मिलाइन्छ। स्रोतले पुष्टि नगरेको दाबी भेटिए समाचार प्रकाशित हुँदैन।

अनुच्छेदहरू छुट्टाछुट्टै देखिन्छन्, जसले मोबाइलमा पनि पढ्न सजिलो हुन्छ।

Source: नमुना स्रोत"""


def recreate_database() -> None:
    conn = get_db_connection()
    conn.autocommit = True
    cur = conn.cursor()
    cur.execute(f"DROP DATABASE IF EXISTS {DEMO_DB} WITH (FORCE)")
    cur.execute(f"CREATE DATABASE {DEMO_DB}")
    conn.close()


def seed() -> None:
    conn = get_db_connection()
    cur = conn.cursor()
    cur.execute("SELECT current_database()")
    if cur.fetchone()[0] != DEMO_DB:
        raise SystemExit("Refusing to add sample stories outside the demo database.")
    cur.execute(
        "INSERT INTO sources (name, website_url) VALUES ('नमुना स्रोत', 'https://example.com') RETURNING id"
    )
    source_id = cur.fetchone()[0]
    cur.execute(
        "INSERT INTO sources (name, website_url, feed_url, ai_processing_allowed) "
        "VALUES ('दोस्रो नमुना स्रोत', 'https://example.org', 'https://example.org/rss.xml', TRUE) RETURNING id"
    )
    second_source = cur.fetchone()[0]
    now = datetime.now(timezone.utc)
    stories = [(category, headline, "published", []) for category, headline in STORIES] + HELD
    for index, (category, headline, status, notes) in enumerate(stories):
        published = status == "published"
        image = next((COMMONS + path for start, path in PHOTOS.items() if headline.startswith(start)), None)
        cur.execute(
            """
            INSERT INTO articles
            (source_id, category_id, original_url, original_language, status, published_at,
             fact_check_status, fact_check_confidence, safety_status, is_breaking, image_url, fact_check_notes)
            SELECT %s, id, %s, 'ne', %s, %s, %s, 0.95, 'passed', %s, %s, %s
            FROM categories WHERE slug = %s RETURNING id
            """,
            (
                source_id,
                f"https://example.com/demo-{index}",
                status,
                now - timedelta(minutes=12 + index * 43) if published else None,
                "failed" if status == "fact_check_failed" else "passed",
                index == 1,
                image,
                json.dumps(notes, ensure_ascii=False),
                category,
            ),
        )
        article_id = cur.fetchone()[0]
        cur.execute(
            "INSERT INTO article_translations (article_id, language, headline, summary, content, is_published) "
            "VALUES (%s, 'ne', %s, %s, %s, %s)",
            (article_id, headline, SUMMARY, CONTENT, published),
        )
        if index == 1:
            cur.execute(
                "INSERT INTO article_sources (article_id, source_id, url, verdict) "
                "VALUES (%s, %s, 'https://example.org/demo', 'confirms')",
                (article_id, second_source),
            )
        if index in (3, 5, 7, 11, 12):
            cur.execute(
                "INSERT INTO article_views (article_id, views) VALUES (%s, %s)", (article_id, 90 - index * 5)
            )
    conn.commit()
    conn.close()


if __name__ == "__main__":
    recreate_database()
    os.environ["DB_NAME"] = DEMO_DB
    migrate()
    seed()
    print("Demo database is ready.")
