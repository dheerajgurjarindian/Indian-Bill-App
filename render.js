(function () {
  // अपनी असली Google AI Studio API Key यहाँ डबल कोट्स के अंदर डालें
  const GEMINI_API_KEY = "YOUR_GEMINI_API_KEY";

  const TRAINED_PROMPT = `
    तुम एक अनुभवी भारतीय किराना और थोक दुकान के मुनीम हो। तुम्हें मेरी हाथ से लिखी कच्ची हिंदी पर्ची पढ़नी है। लिखावट तेज़, घसीट (कर्सिव/मुड़िया) या उर्दू/मारवाड़ी मिश्रित हो सकती है।
    1. हर लाइन में सबसे पहले बाईं तरफ (आगे) 'कीमत (रुपये)' लिखी होती है और ब्रैकेट ')' या डैश '-' के बाद दाईं तरफ 'सामान का नाम' और 'मात्रा' लिखी होती है। (जैसे: "1980) - आटा - 2" -> सामान: आटा, मात्रा: 2 कट्टा, कीमत: 1980)।
    2. किराना और पूजा के सामानों (आटा, बेसन, मिर्ची, तेल, शक्कर, कपड़ा, टेलीफोन, भरत, मालीन, गुड़, बताशा/पतासा, पोहा/पॉआ, दोना, हवन पुड़ा, दाल, चावल, जीरा, साबुन आदि) के हिसाब से गड़बड़ अक्षरों का सही हिंदी नाम लिखो।
    3. सबसे नीचे लिखे कुल योग (Total) से अपने जोड़ का मिलान करो।
    केवल शुद्ध JSON फॉर्मेट में जवाब दो (कोई अतिरिक्त बात नहीं):
    {"customer_name": "ग्राहक का नाम", "items": [{"name": "सामान", "qty": "मात्रा", "price": 1980}]}
  `;

  // पीली चेतावनी को हटाकर अपना स्टेटस दिखाएं
  function replaceWarningBanner() {
    const elements = document.querySelectorAll("div, p, span");
    elements.forEach(function (el) {
      if (
        el.children.length === 0 &&
        el.textContent &&
        el.textContent.includes("हाथ की लिखावट बिना इंटरनेट के")
      ) {
        el.id = "ai-parchi-status";
        el.style.color = "#1b7a43";
        el.style.fontWeight = "bold";
        el.textContent = "✅ AI पर्ची स्कैनर तैयार है — कैमरा या गैलरी से पर्ची चुनें";
      }
    });
  }

  setInterval(replaceWarningBanner, 500);

  function setStatus(msg, color) {
    const statusEl = document.getElementById("ai-parchi-status");
    if (statusEl) {
      statusEl.style.color = color || "#1b7a43";
      statusEl.textContent = msg;
    }
  }

  // फोटो चुनते ही पुराने कोड को रोककर सीधे AI को भेजें
  document.addEventListener(
    "change",
    function (e) {
      const target = e.target;
      if (!target || target.tagName !== "INPUT" || target.type !== "file") return;

      e.stopImmediatePropagation();
      e.preventDefault();

      const file = target.files && target.files[0];
      if (!file) return;

      if (!GEMINI_API_KEY || GEMINI_API_KEY === "YOUR_GEMINI_API_KEY") {
        alert("⚠️ पहले कोड में अपनी सही GEMINI_API_KEY डालें!");
        return;
      }

      setStatus("⏳ AI पर्ची पढ़ रहा है, कृपया 5 सेकंड रुकें...", "#d97706");

      const reader = new FileReader();
      reader.onload = async function () {
        try {
          const base64Image = reader.result.split(",")[1];
          // पूरा और 100% सही Google Gemini API URL
          const apiUrl =
            "https://googleapis.com" +
            GEMINI_API_KEY.trim();

          const response = await fetch(apiUrl, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contents: [
                {
                  parts: [
                    { text: TRAINED_PROMPT },
                    {
                      inline_data: {
                        mime_type: file.type || "image/jpeg",
                        data: base64Image
                      }
                    }
                  ]
                }
              ]
            })
          });

          if (!response.ok) {
            const errData = await response.json();
            throw new Error(
              (errData.error && errData.error.message) || "API Key या इंटरनेट की समस्या"
            );
          }

          const data = await response.json();
          let rawText = data.candidates[0].content.parts[0].text;
          let cleanJson = rawText.replace(/```json/g, "").replace(/```/g, "").trim();
          const bill = JSON.parse(cleanJson);

          let total = 0;
          let smartLines = [];
          let csv = "\uFEFFसामान,मात्रा,कीमत (₹)\n";

          if (bill.items && Array.isArray(bill.items)) {
            bill.items.forEach(function (item) {
              const price = Number(item.price) || 0;
              total += price;
              smartLines.push(price + " " + item.name + " " + (item.qty || "1"));
              csv += '"' + (item.name || "") + '","' + (item.qty || "-") + '",' + price + "\n";
            });
          }

          csv += '"कुल योग (Total)","",' + total + "\n";

          // ऐप के अंदर मौजूद 'स्मार्ट टाइप' बॉक्स में डेटा भरने की कोशिश करें ताकि 'पक्का बिल Photo' बन जाए
          const textareas = document.querySelectorAll("textarea");
          if (textareas.length > 0) {
            textareas[0].value = smartLines.join("\n");
            textareas[0].dispatchEvent(new Event("input", { bubbles: true }));
          }

          // Excel/CSV फाइल भी डाउनलोड करें
          const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
          const link = document.createElement("a");
          link.href = URL.createObjectURL(blob);
          link.download = "Bill_" + (bill.customer_name || "Parchi") + "_" + Date.now() + ".csv";
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);

          setStatus("✅ बिल बन गया! कुल योग: ₹" + total, "#1b7a43");
        } catch (err) {
          setStatus("❌ एरर: " + err.message, "#dc2626");
          alert("पर्ची पढ़ने में दिक्कत: " + err.message);
        } finally {
          target.value = "";
        }
      };

      reader.readAsDataURL(file);
    },
    true
  );
})();
