"""
Google Maps Scraper
Handles automated data collection and API synchronization.
"""

import time, json, os, random, requests
from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.chrome.service import Service
from selenium.webdriver.chrome.options import Options
from selenium.webdriver.support.ui import WebDriverWait
from selenium.webdriver.support import expected_conditions as EC
from webdriver_manager.chrome import ChromeDriverManager
from dotenv import load_dotenv

load_dotenv()

QUERIES = [
    "Hotels in Delhi", "Restaurants in Mumbai", "Software Companies in Bangalore",
    "Schools in Pune", "Hospitals in Hyderabad", "Gyms in Chennai", 
    "Cafes in Kolkata", "Real Estate Agents in Ahmedabad", "Lawyers in Jaipur",
    "Doctors in Lucknow", "IT Parks in Noida", "Malls in Gurgaon"
]

TARGET = 550
API_URL = os.getenv("API_URL", "http://localhost:8000/insert-bulk")
API_KEY = os.getenv("API_KEY", "honeybee_secure_token_2024")
CACHE_FILE = os.getenv("CACHE_FILE", "temp_scraped_data.json")
HEADLESS = True


def setup_driver():
    opts = Options()
    if HEADLESS:
        opts.add_argument("--headless=new")
    opts.add_argument("--no-sandbox")
    opts.add_argument("--disable-dev-shm-usage")
    opts.add_argument("--disable-blink-features=AutomationControlled")
    opts.add_argument("--window-size=1920,1080")
    opts.add_argument(
        "user-agent=Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
    )
    opts.add_experimental_option("excludeSwitches", ["enable-automation"])
    opts.add_experimental_option('useAutomationExtension', False)
    driver = webdriver.Chrome(
        service=Service(ChromeDriverManager().install()), options=opts
    )
    driver.execute_script(
        "Object.defineProperty(navigator, 'webdriver', {get: () => undefined})"
    )
    driver.set_page_load_timeout(45)
    return driver


def find_scroll_container(driver):
    """find the scrollable results panel"""
    selectors = [
        ('div[role="feed"]', 'CSS'), ('div[class*="m6QErb"]', 'CSS'),
        ('.m6QErb', 'CSS'), ('div[role="region"]', 'CSS'),
        ('//*[@role="feed"]', 'XPath'),
    ]
    wait = WebDriverWait(driver, 15)
    for sel, method in selectors:
        try:
            by = By.CSS_SELECTOR if method == 'CSS' else By.XPATH
            elem = wait.until(EC.presence_of_element_located((by, sel)))
            if elem:
                print(f"   found scroll container: {sel}")
                return elem
        except:
            pass
    print("   no scroll container found, using body fallback")
    return None


def get_cards(driver):
    for sel in ['a.hfpxzc', 'a[href*="/maps/place/"]', '[role="article"]']:
        try:
            cards = driver.find_elements(By.CSS_SELECTOR, sel)
            if cards:
                return cards
        except:
            pass
    return []


def extract_details(driver, card, query):
    """click a card and pull business info from the details pane"""
    try:
        name = card.get_attribute("aria-label")
        if not name:
            try:
                name = card.find_element(By.CLASS_NAME, "fontHeadlineSmall").text
            except:
                name = card.text.split('\n')[0]
        if not name or len(name.strip()) < 2:
            return None

        parts = query.split(" in ")
        cat = parts[0] if len(parts) > 0 else "Other"
        city = parts[1] if len(parts) > 1 else "Unknown"
        phone, addr = "Not Available", f"Located in {city}"

        try:
            driver.execute_script(
                "arguments[0].scrollIntoView({block: 'center'});", card
            )
            time.sleep(0.5)
            driver.execute_script("arguments[0].click();", card)
            time.sleep(random.uniform(2.0, 3.0))

            # wait for the name in the side panel to match the card name
            # this prevents scraping the previous business's info if the panel is slow
            try:
                WebDriverWait(driver, 5).until(
                    lambda d: d.find_element(By.CLASS_NAME, "DUwDvf").text.strip().lower() in name.lower() or
                             name.lower() in d.find_element(By.CLASS_NAME, "DUwDvf").text.strip().lower()
                )
            except:
                pass # if it doesn't match after 5s, we try anyway

            # grab address from details pane
            try:
                el = driver.find_element(
                    By.XPATH,
                    "//button[@data-item-id='address']"
                    "//div[contains(@class, 'Io6YTe')]"
                )
                if el:
                    addr = el.text
            except:
                try:
                    els = driver.find_elements(By.CLASS_NAME, "Io6YTe")
                    if els:
                        addr = els[0].text
                except:
                    pass

            # grab phone number
            try:
                el = driver.find_element(
                    By.XPATH,
                    "//button[contains(@data-item-id, 'phone:tel')]"
                    "//div[contains(@class, 'Io6YTe')]"
                )
                if el:
                    phone = el.text
            except:
                try:
                    el = driver.find_element(
                        By.XPATH,
                        "//button[contains(@aria-label, 'Phone')]"
                    )
                    phone = el.get_attribute("aria-label").replace("Phone: ", "")
                except:
                    pass
        except:
            pass

        return {
            "business_name": name.strip(), "category": cat.strip(),
            "city": city.strip(), "address": addr,
            "phone": phone, "source": "Google Maps"
        }
    except:
        return None


def scrape(existing_data=None):
    driver = setup_driver()
    results = existing_data if existing_data else []
    seen = set(item['business_name'] for item in results)

    try:
        for query in QUERIES:
            if len(results) >= TARGET:
                print(f"\nhit target! {len(results)} listings")
                break

            print(f"\n{'='*50}\nsearching: {query}\n{'='*50}")
            try:
                url = f"https://www.google.com/maps/search/{query.replace(' ', '+')}"
                driver.get(url)
                WebDriverWait(driver, 20).until(
                    EC.presence_of_element_located(
                        (By.CSS_SELECTOR, 'div[role="feed"], .hfpxzc')
                    )
                )
                time.sleep(3)
                container = find_scroll_container(driver)
                prev_count, stale, scrolls = 0, 0, 0

                while scrolls < 15 and len(results) < TARGET:
                    scrolls += 1
                    cards = get_cards(driver)
                    print(f"   scroll {scrolls}: {len(cards)} cards")
                    new_this_round = 0

                    for card in cards:
                        try:
                            label = card.get_attribute("aria-label")
                            if label and label not in seen:
                                data = extract_details(driver, card, query)
                                if data and data['business_name'] not in seen:
                                    results.append(data)
                                    seen.add(data['business_name'])
                                    new_this_round += 1
                                    if len(results) % 10 == 0:
                                        print(f"     >> {len(results)}/{TARGET}")
                                        save_json(results)
                                        push_to_api(results[-10:])
                                    if len(results) >= TARGET:
                                        break
                        except:
                            continue

                    if len(results) >= TARGET:
                        break
                    try:
                        if container:
                            driver.execute_script(
                                'arguments[0].scrollTop = arguments[0].scrollHeight',
                                container
                            )
                        else:
                            driver.execute_script('window.scrollBy(0, 1000)')
                        time.sleep(random.uniform(2, 4))
                    except:
                        break

                    if len(cards) == prev_count and new_this_round == 0:
                        stale += 1
                        if stale >= 3:
                            print("   no new results, moving on")
                            break
                    else:
                        stale = 0
                        prev_count = len(cards)

                print(f"   query done. total: {len(results)}")
            except Exception as e:
                print(f"   error: {str(e)[:80]}")
                continue
    finally:
        try:
            driver.quit()
        except:
            pass
    return results


def save_json(data):
    with open(CACHE_FILE, 'w', encoding='utf-8') as f:
        json.dump(data, f, indent=2, ensure_ascii=False)

def load_json():
    if os.path.exists(CACHE_FILE):
        try:
            with open(CACHE_FILE, 'r', encoding='utf-8') as f:
                return json.load(f)
        except:
            return None
    return None

def push_to_api(data):
    try:
        headers = {"X-API-Key": API_KEY}
        for i in range(0, len(data), 100):
            batch = data[i:i+100]
            r = requests.post(API_URL, json=batch, headers=headers, timeout=30)
            status = "ok" if r.status_code == 200 else f"fail ({r.status_code})"
            print(f"   batch {i//100+1}: {status}")
        return True
    except Exception as e:
        print(f"   api error: {e}")
        return False


if __name__ == "__main__":
    print(f"\nHONEYBEE SCRAPER v2 | mode: {'headless' if HEADLESS else 'visible'}")
    
    # load what we already have
    scraped = load_json() or []
    current_count = len(scraped)
    
    if current_count < TARGET:
        print(f"Current listings: {current_count}. Scraping for {TARGET - current_count} more...")
        try:
            new_results = scrape(scraped)
            scraped = new_results
        except KeyboardInterrupt:
            print("\nStopped by user")
        except Exception as e:
            print(f"\nError: {e}")
    else:
        print(f"Target already reached ({current_count} listings).")

    if scraped:
        print(f"\nFinal count: {len(scraped)} listings")
        push_to_api(scraped)
        print("Done!")
    else:
        print("\nNo data. Check connection and try again.")
