#include <ESP8266WiFi.h>
#include <Firebase_ESP_Client.h>
#include <Adafruit_NeoPixel.h>
#include "addons/TokenHelper.h"
#include "addons/RTDBHelper.h"


#define WIFI_SSID " your wifi ssid"
#define WIFI_PASSWORD " your wifi password"

#define API_KEY " your firebase api key"
#define DATABASE_URL " your firebase database url" 

#define LED_PIN D4
#define LED_COUNT 26


Adafruit_NeoPixel strip(LED_COUNT, LED_PIN, NEO_GRB + NEO_KHZ800);
FirebaseData fbdo;
FirebaseAuth auth;
FirebaseConfig config;


const unsigned long LETTER_DISPLAY_MS = 2000;    
const unsigned long REPEAT_BLINK_MS = 150;       
const unsigned long FLICKER_TOTAL_MS = 3000;     
const unsigned long FLICKER_STEP_MS = 100;       


uint32_t paletteColors[] = {
  strip.Color(255, 0, 0),   
  strip.Color(0, 0, 255),   
  strip.Color(0, 255, 0),   
  strip.Color(255, 255, 0)  
};
const uint8_t PALETTE_SIZE = 4;


int letterToIndex(char letter) {
  if (letter >= 'A' && letter <= 'Z') return letter - 'A';
  if (letter >= 'a' && letter <= 'z') return letter - 'a';
  return -1;
}


void lightLetter(char letter, uint32_t color, unsigned long duration) {
  int index = letterToIndex(letter);
  if (index >= 0 && index < LED_COUNT) {
    strip.setPixelColor(index, color);
    strip.show();
    delay(duration);
    strip.setPixelColor(index, 0);
    strip.show();
  } else {
    
    delay(duration);
  }
}


void flickerAnimation() {
  unsigned long start = millis();
  while (millis() - start < FLICKER_TOTAL_MS) {
    
    for (int i = 0; i < LED_COUNT; i++) {
      bool onThisFrame = (random(0, 100) < 50); 
      if (onThisFrame) {
        uint8_t c = random(0, PALETTE_SIZE);
        strip.setPixelColor(i, paletteColors[c]);
      } else {
        strip.setPixelColor(i, 0);
      }
    }
    strip.show();
    delay(FLICKER_STEP_MS);
  }
  
  strip.clear();
  strip.show();
}

void setup() {
  Serial.begin(115200);
  strip.begin();
  strip.clear();
  strip.show();

  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  Serial.print("Connecting to WiFi");
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.println("✅ Connected!");

  config.api_key = API_KEY;
  config.database_url = DATABASE_URL;
  Firebase.signUp(&config, &auth, "", "");
  Firebase.begin(&config, &auth);
  Firebase.reconnectWiFi(true);
  Serial.println("Firebase ready.");
}

void loop() {
  if (Firebase.RTDB.getJSON(&fbdo, "/messages")) {
    FirebaseJson &json = fbdo.jsonObject();
    size_t len = json.iteratorBegin();
    String firstKey = "";
    unsigned long oldestTime = ULONG_MAX;

    
    FirebaseJsonData data;

    
    for (size_t i = 0; i < len; i++) {
      FirebaseJson::IteratorValue value = json.valueAt(i);
      String key = value.key;
      FirebaseJson msg = value.value;
      msg.get(data, "time");  
      unsigned long t = data.to<int>();
      if (t < oldestTime) {
        oldestTime = t;
        firstKey = key;
      }
    }
    json.iteratorEnd();

    if (firstKey != "") {
      String base = "/messages/" + firstKey;
      String name, message;

      if (Firebase.RTDB.getString(&fbdo, base + "/name"))
        name = fbdo.stringData();

      if (Firebase.RTDB.getString(&fbdo, base + "/message"))
        message = fbdo.stringData();

      Serial.printf("🎬 Now displaying: %s (%s)\n", name.c_str(), message.c_str());
      Firebase.RTDB.setString(&fbdo, base + "/status", "reading");

      for (int i = 0; i < message.length(); i++) {
        char letter = message[i];

        
        uint8_t c = random(0, PALETTE_SIZE);
        uint32_t color = paletteColors[c];

        
        lightLetter(letter, color, LETTER_DISPLAY_MS);

        
        if (i + 1 < message.length() && message[i + 1] == letter) {
          int idx = letterToIndex(letter);
          if (idx >= 0 && idx < LED_COUNT) {
            
            strip.setPixelColor(idx, color);
            strip.show();
            delay(REPEAT_BLINK_MS);
            strip.setPixelColor(idx, 0);
            strip.show();
            delay(REPEAT_BLINK_MS);
          } else {
            
            delay(REPEAT_BLINK_MS * 2);
          }
        }
      }

      
      flickerAnimation();

      Firebase.RTDB.deleteNode(&fbdo, base);
      Serial.println("✅ Finished and deleted from queue.");
    } else {
      Serial.println("📭 No messages found.");
    }
  }

  delay(1000);
}
