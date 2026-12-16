(function () {
  // 1. यहाँ अपनी Google AI Studio की API Key डालें
  const GEMINI_API_KEY = "YOUR_GEMINI_API_KEY";

  const TRAINED_PROMPT = `
    तुम एक अनुभवी भारतीय किराना और थोक दुकान के मुनीम हो। तुम्हें मेरी हाथ से लिखी कच्ची हिंदी पर्ची पढ़नी है। लिखावट तेज़, घसीट (कर्सिव/मुड़िया) या गड़बड़ हो सकती है।
    1. हर लाइन में सबसे पहले बाईं तरफ (आगे) 'कीमत (रुपये)' लिखी होती है और ब्रैकेट ')' या डैश '-' के बाद दाईं तरफ 'सामान का नाम' और 'मात्रा' लिखी होती है। (जैसे: "1980) - आटा - 2" -> सामान: आटा, मात्रा: 2 कट्टा, कीमत: 1980)।
    2. किराना और पूजा के सामानों (आटा, बेसन, मिर्ची, तेल, शक्कर, कपड़ा, टेलीफोन, भरत, मालीन, गुड़, बताशा/पतासा, पोहा/पॉआ, दोना, हवन पुड़ा, दाल, चावल, जीरा, साबुन आदि) के हिसाब से गड़बड़ अक्षरों का सही हिंदी नाम लिखो।
    3. सबसे नीचे लिखे कुल योग (Total) से अपने जोड़ का मिलान करो।
    केवल शुद्ध JSON फॉर्मेट में जवाब दो (कोई अतिरिक्त बात नहीं):
    {"customer_name": "ग्राहक का नाम", "items": [{"name": "सामान", "qty": "मात्रा", "price": 1980}]}
  `;

  // 2. पीली चेतावनी को हमेशा छुपाए रखने का पक्का तरीका
  function hideOldWarning() {
    const elements = document.querySelectorAll("div, p, span, small, label");
    for (let i = 0; i < elements.length; i++) {
      const el = elements[i];
      if (
        el.children.length === 0 &&
        el.textContent &&
        el.textContent.includes("हाथ की लिखावट बिना इंटरनेट के")
      ) {
        el.style.setProperty("display", "none", "important");
      }
    }
  }

  // पेज लोड होने पर और हर क्लिक के बाद चेतावनी छुपाएं
  setInterval(hideOldWarning, 500);

  // 3. पुराने कोड को पूरी तरह ब्लॉक करके फोटो को सीधे AI के पास भेजें (Capture Phase)
  document.addEventListener(
    "change",
    function (e) {
      const target = e.target;
      if (!target || target.tagName !== "INPUT" || target.type !== "file") {
        return;
      }

      // पुराने कोड को यहीं रोक दें ताकि वह एरर न दे
      e.stopImmediatePropagation();
      e.preventDefault();

      const file = target.files && target.files[0];
      if (!file) return;

      if (!GEMINI_API_KEY || GEMINI_API_KEY === "YOUR_GEMINI_API_KEY") {
        alert("कृपया पहले parchi_ai_v2.js में अपनी सही GEMINI_API_KEY डालें!");
        return;
      }

      alert("⏳ पर्ची पढ़ी जा रही है, कृपया 5 सेकंड रुकें...");

      const reader = new FileReader();
      reader.onload = async function () {
        try {
          const base64Image = reader.result.split(",")[1];
          const endpoint =
            "https://googleapis.com" +
            GEMINI_API_KEY;

          const response = await fetch(endpoint, {
            method: "POST",
            headers: {
              "Content-Type": "application/json"
            },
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
            const errJson = await response.json();
            throw new Error(
              (errJson.error && errJson.error.message) || "API से संपर्क नहीं हो पाया"
            );
          }

          const data = await response.json();
          let rawText = data.candidates[0].content.parts[0].text;
          let cleanJson = rawText
            .replace(/```json/g, "")
            .replace(/```/g, "")
            .trim();

          const bill = JSON.parse(cleanJson);

          // कुल योग (Total) निकालें और Excel/CSV फाइल बनाएं
          let total = 0;
          let csv = "\uFEFFसामान,मात्रा,कीमत (₹)\n";

          if (bill.items && Array.isArray(bill.items)) {
            bill.items.forEach(function (item) {
              const price = Number(item.price) || 0;
              total += price;
              csv +=
                '"' +
                (item.name || "") +
                '","' +
                (item.qty || "-") +
                '",' +
                price +
                "\n";
            });
          }

          csv += '"कुल योग (Total)","",' + total + "\n";

          const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
          const link = document.createElement("a");
          link.href = URL.createObjectURL(blob);
          link.download =
            "Bill_" + (bill.customer_name || "Parchi") + "_" + Date.now() + ".csv";
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);

          alert("✅ बिल तैयार है! कुल योग: ₹" + total);
        } catch (err) {
          alert("❌ समस्या आई: " + err.message);
        } finally {
          target.value = "";
        }
      };

      reader.readAsDataURL(file);
    },
    true // 'true' का मतलब है कि यह कोड पुराने कोड से पहले चलेगा
  );
})();
