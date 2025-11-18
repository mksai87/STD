const firebaseConfig = {
  // enter yor config here #MKsai
};

firebase.initializeApp(firebaseConfig);
const db = firebase.database();

let currentUserMessageId = null;
let currentUserName = "";
let thunderInterval;

document.addEventListener("DOMContentLoaded", function () {
  checkUserName();

  startThunderEffects();

  document.getElementById("message").addEventListener("input", updateCharCount);

  db.ref("messages").on("value", updateQueue);

  db.ref("history").on("value", updateHistory);

  findCurrentlyReadingMessage();

  db.ref("video").on("value", updateVideoEmbed);

  db.ref("alphabet/STDCount").on("value", updateSTDCount);
});

function checkUserName() {
  currentUserName = localStorage.getItem("ledBoardUserName");

  if (currentUserName) {
    document.getElementById("nameModal").style.display = "none";
    document.getElementById("displayUserName").textContent = currentUserName;
  } else {
    document.getElementById("nameModal").style.display = "flex";
  }
}

function saveUserName() {
  const userNameInput = document.getElementById("userName");
  const name = userNameInput.value.trim();

  if (name) {
    currentUserName = name;
    localStorage.setItem("ledBoardUserName", name);
    document.getElementById("nameModal").style.display = "none";
    document.getElementById("displayUserName").textContent = name;
  } else {
    alert("Please enter your name");
  }
}

function updateVideoEmbed(snapshot) {
  const videoEmbed = snapshot.val();
  const videoContainer = document.querySelector(".video-container");

  if (videoEmbed && videoEmbed !== "") {
    let processedEmbed = processVideoEmbed(videoEmbed);
    videoContainer.innerHTML = processedEmbed;
  } else {
    videoContainer.innerHTML = `
      <div class="offline-message">
        <h3>📡 Stream Offline</h3>
        <p>Live stream will appear here when available</p>
      </div>
    `;
  }
}

function processVideoEmbed(embedCode) {
  let embedString = embedCode.toString();

  if (embedString.includes("youtube.com") || embedString.includes("youtu.be")) {
    if (embedString.includes('src="')) {
      const srcMatch = embedString.match(/src="([^"]*)"/);
      if (srcMatch) {
        let srcUrl = srcMatch[1];

        srcUrl = srcUrl.replace(/autoplay=[^&]*&?/, "");
        srcUrl = srcUrl.replace(/mute=[^&]*&?/, "");

        const separator = srcUrl.includes("?") ? "&" : "?";
        srcUrl += `${separator}autoplay=1&mute=1&playsinline=1`;

        embedString = embedString.replace(/src="[^"]*"/, `src="${srcUrl}"`);
      }
    }

    embedString = embedString.replace(
      "<iframe",
      '<iframe allow="autoplay; encrypted-media" allowfullscreen'
    );
  }

  return embedString;
}

function updateSTDCount() {
  db.ref("STDCount")
    .once("value")
    .then((snapshot) => {
      let count = snapshot.val() || 0;

      count++;

      db.ref("STDCount").set(count);

      const visitorElement = document.createElement("p");
      visitorElement.id = "STDCount";
      visitorElement.style.fontSize = "1.5rem";
      visitorElement.style.color = "lightgreen";
      visitorElement.textContent = `👁${count}`;

      const navButtons = document.querySelector(".nav-buttons");
      navButtons.insertBefore(visitorElement, navButtons.firstChild);
    })
    .catch((error) => {
      console.error("Error updating visitor count:", error);
    });
}

function buySTD() {
  const text = "I want to buy stranger things display";
  const url = `https://api.whatsapp.com/send/?phone=917794843774&text=${encodeURIComponent(
    text
  )}&type=phone_number&app_absent=0`;
  window.open(url, "_blank");
}

function updateCharCount() {
  const messageInput = document.getElementById("message");
  let message = messageInput.value;
  const count = message.length;

  if (count > 26) {
    message = message.substring(0, 26);
    messageInput.value = message;
  }

  document.getElementById("charCount").textContent = `${message.length}/26`;

  if (message.length >= 26) {
    document.getElementById("charCount").style.color = "#ff4444";
  } else {
    document.getElementById("charCount").style.color = "#ccc";
  }
}

function startThunderEffects() {
  thunderInterval = setInterval(() => {
    createThunder();
  }, 3000 + Math.random() * 3000);
}

function createThunder() {
  const thunderContainer = document.getElementById("thunderContainer");
  const thunder = document.createElement("div");
  thunder.className = "thunder";
  thunderContainer.appendChild(thunder);

  setTimeout(() => {
    if (thunder.parentNode) {
      thunder.parentNode.removeChild(thunder);
    }
  }, 2000);
}

function findCurrentlyReadingMessage() {
  db.ref("messages").on("value", (snapshot) => {
    const data = snapshot.val();
    if (data) {
      const messages = Object.values(data);
      const readingMessage = messages.find((msg) => msg.status === "reading");

      if (readingMessage) {
        updateCurrentMessageDisplay(readingMessage);
        updateQueuePosition(readingMessage.time, messages);
      } else {
        document.getElementById("currentName").textContent =
          "Waiting for messages...";
        document.getElementById("queuePosition").textContent = " --";
      }
    } else {
      document.getElementById("currentName").textContent =
        "Waiting for messages...";
      document.getElementById("queuePosition").textContent = " --";
    }
  });
}

function updateCurrentMessageDisplay(message) {
  document.getElementById("currentName").textContent =
    message.name + ": " + message.message;
}

function updateQueuePosition(messageTime, messages) {
  const sortedMessages = messages.sort((a, b) => a.time - b.time);
  const position =
    sortedMessages.findIndex((msg) => msg.time === messageTime) + 1;
  const total = sortedMessages.length;

  document.getElementById(
    "queuePosition"
  ).textContent = ` ${position}/${total}`;
}

function validateMessageLength(message) {
  return message.length <= 26;
}

async function sendMessage() {
  if (!currentUserName) {
    alert("Please enter your name first!");
    document.getElementById("nameModal").style.display = "flex";
    return;
  }

  const message = document.getElementById("message").value.trim().toUpperCase();

  if (!message) {
    alert("Please enter a message!");
    return;
  }

  if (!validateMessageLength(message)) {
    alert("Message too long! Maximum 26 characters allowed.");
    return;
  }

  if (!/^[A-Z\s]+$/.test(message)) {
    alert("Message can only contain letters A-Z and spaces!");
    return;
  }

  const time = Date.now();
  currentUserMessageId = time;

  try {
    await db.ref("messages/" + time).set({
      name: currentUserName,
      message,
      time,
      status: "pending",
    });

    await db.ref("history/" + time).set({
      name: currentUserName,
      message,
      time,
    });

    document.getElementById("message").value = "";
    document.getElementById("charCount").textContent = "0/26";
    document.getElementById("charCount").style.color = "#ccc";

    console.log("Message sent successfully to both queue and history");
  } catch (error) {
    console.error("Error sending message:", error);
    alert("Error sending message. Please try again.");
  }
}

function updateQueue(snapshot) {
  const ul = document.getElementById("queue");
  ul.innerHTML = "";

  const data = snapshot.val();
  if (data) {
    const sorted = Object.values(data).sort((a, b) => a.time - b.time);

    sorted.forEach((msg, i) => {
      const li = document.createElement("li");

      if (msg.time === currentUserMessageId) {
        li.classList.add("highlighted");
      }

      if (msg.status === "reading") {
        li.style.background = "rgba(0, 139, 0, 0.3)";
        li.style.borderLeft = "3px solid #00ff00";
      }

      li.textContent = `#${i + 1} - ${msg.name}: ${msg.message} (${
        msg.status
      })`;
      ul.appendChild(li);
    });
  } else {
    ul.innerHTML = "<li><i>No messages in queue</i></li>";
  }
}

function updateHistory(snapshot) {
  const ul = document.getElementById("history");
  ul.innerHTML = "";

  const data = snapshot.val();
  if (data) {
    const sorted = Object.values(data).sort((a, b) => b.time - a.time);

    sorted.forEach((msg, i) => {
      const li = document.createElement("li");
      const date = new Date(msg.time);
      const timeString = date.toLocaleString();

      li.textContent = `${msg.name}: ${msg.message} - ${timeString}`;
      ul.appendChild(li);
    });

    if (sorted.length > 10) {
      ul.style.maxHeight = "300px";
      ul.style.overflowY = "auto";
    }
  } else {
    ul.innerHTML = "<li><i>No message history</i></li>";
  }
}

function openTab(tabName) {
  const tabContents = document.getElementsByClassName("tab-content");
  for (let i = 0; i < tabContents.length; i++) {
    tabContents[i].classList.remove("active");
  }

  const tabButtons = document.getElementsByClassName("tab-button");
  for (let i = 0; i < tabButtons.length; i++) {
    tabButtons[i].classList.remove("active");
  }

  document.getElementById(tabName + "-tab").classList.add("active");
  event.currentTarget.classList.add("active");
}

function shareQR() {
  const qrUrl =
    "https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=upi://pay?pa=your-upi-id@okaxis&pn=MK%20Sai&am=1&cu=INR";

  const newTab = window.open();
  if (newTab) {
    newTab.document.write(`
      <html>
        <head>
          <title>Support My Projects ❤️</title>
          <style>
            body {
              font-family: system-ui, Arial, sans-serif;
              text-align: center;
              background: linear-gradient(135deg, #1a1a1a, #2a0a0a);
              color: white;
              margin: 0;
              padding: 20px;
              min-height: 100vh;
              display: flex;
              flex-direction: column;
              justify-content: center;
              align-items: center;
            }
            .container {
              background: rgba(255, 255, 255, 0.1);
              backdrop-filter: blur(10px);
              padding: 30px;
              border-radius: 20px;
              box-shadow: 0 8px 32px rgba(139, 0, 0, 0.5);
              max-width: 400px;
              width: 90%;
              border: 2px solid #8b0000;
            }
            img {
              width: 280px;
              border-radius: 12px;
              margin: 20px 0;
              border: 3px solid #8b0000;
            }
            h2 {
              color: #ff4444;
              margin-bottom: 10px;
              text-shadow: 0 0 10px rgba(255, 0, 0, 0.5);
            }
            p {
              font-size: 16px;
              line-height: 1.5;
              margin: 10px 0;
            }
            .gpay-button {
              background: #8b0000;
              color: white;
              border: none;
              padding: 15px 30px;
              border-radius: 8px;
              font-size: 16px;
              font-weight: bold;
              cursor: pointer;
              margin: 20px 0;
              display: inline-flex;
              align-items: center;
              gap: 10px;
              transition: all 0.3s ease;
            }
            .gpay-button:hover {
              background: #ff4444;
              transform: translateY(-2px);
              box-shadow: 0 5px 15px rgba(255, 0, 0, 0.4);
            }
            .upi-id {
              background: rgba(255, 255, 255, 0.2);
              padding: 10px;
              border-radius: 8px;
              margin: 15px 0;
              font-family: monospace;
              font-size: 14px;
              border: 1px solid #8b0000;
            }
            .instructions {
              text-align: left;
              background: rgba(255, 255, 255, 0.1);
              padding: 15px;
              border-radius: 8px;
              margin: 15px 0;
              border: 1px solid #8b0000;
            }
            .instructions ol {
              margin: 10px 0;
              padding-left: 20px;
            }
            .instructions li {
              margin: 8px 0;
            }
          </style>
        </head>
        <body>
          <div class="container">
            <h2>Support My Projects ❤️</h2>
            <p>Your support helps me build more amazing projects like this one!</p>
            
            <img src="/img/qr.jpeg" alt="UPI QR Code" />
                 
            <button class="gpay-button" onclick="">
<a href="upi://pay?pa=8106783774-2@ybl&pn=MAKKENA%20%20SAI%20KRISHNA&mc=0000&mode=02&purpose=00"
   style="padding: 12px 20px; background: #4CAF50; color: white; font-weight: bold; 
          text-decoration: none; border-radius: 6px; display: inline-block;">
    Pay Now
</a>


            </button>
            
            <div class="instructions">
              <p><strong>How to pay:</strong></p>
              <ol>
                <li>Click the GPay button above</li>
                <li>Or scan the QR code with any UPI app</li>
                <li>Enter the amount you wish to donate</li>
                <li>Complete the payment</li>
              </ol>
            </div>
            
            <p style="font-size: 14px; opacity: 0.8;">
              Thank you for your support! 
            </p>
          </div>

          <script>
            function shareToGPay() {
              
              const gpayUrl = 'gpay://upi/pay?pa=your-upi-id@okaxis&pn=MK%20Sai&mc=9399&tid=' + Date.now() + '&tr=donation' + Date.now() + '&tn=Support%20MK%20Sai%27s%20Projects&am=1&cu=INR';
              
              
              window.location.href = gpayUrl;
              
              
              setTimeout(() => {
                window.open('https://gpay.app.goo.gl/donation', '_blank');
              }, 500);
            }
            
            
            function copyUPI() {
              navigator.clipboard.writeText('your-upi-id@okaxis').then(() => {
                alert('UPI ID copied to clipboard!');
              });
            }
          </script>
        </body>
      </html>
    `);
    newTab.document.close();
  }
}
