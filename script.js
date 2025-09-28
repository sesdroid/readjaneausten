// Grab elements
const container = document.getElementById("text-container");
const searchInput = document.getElementById("search");
const chaptersDiv = document.getElementById("chapters");
let freqDiv = document.getElementById("word-frequency"); // new div for frequency
let sentimentDiv = document.getElementById("sentiment-output");

// Load the text file
fetch("anger.txt")
  .then(response => response.text())
  .then(text => {
    fullText = text;
    splitIntoChapters(text);
  displayChapter(0); // show the first chapter
  buildChapterMenu();
  enableSearch();
  setupFrequencyDiv();
  setupSentimentDiv();
  });

// --- Split the text by chapters ---
function splitIntoChapters(text) {
  // Regex to find "CHAPTER I", "CHAPTER II", etc.
  const parts = text.split (/CHAPTER\s+[1234567890]+/i);

  // First part might be preface/title
  chapters = parts.map((part, index) => ({
    title: index === 0 ? "Preface" : `Chapter ${index}`,
    content: part.trim()
  }));
}

// --- Display a specific chapter ---
function displayChapter(index) {
  container.innerHTML = chapters[index].content;
  container.scrollTop = 0; // reset scroll
  if (freqDiv) freqDiv.innerHTML = ""; // clear frequency on chapter change
  // Remove character network if present
  const networkDiv = document.getElementById("character-network");
  if (networkDiv) {
    networkDiv.parentNode.removeChild(networkDiv);
  }
  // Show sentiment, search bar, and custom header
  if (sentimentDiv) sentimentDiv.style.display = "";
  if (searchInput) searchInput.style.display = "";
  const customHeader = document.getElementById("custom-header");
  if (customHeader) customHeader.style.display = "";
  // Sentiment analysis
  if (sentimentDiv) {
    const sentiment = getSentiment(chapters[index].content);
    sentimentDiv.innerHTML = `<strong>Sentiment:</strong> ${sentiment.label} (${sentiment.score})`;
  }
}

// --- Build clickable chapter menu ---
function buildChapterMenu() {
  chaptersDiv.innerHTML = ""; // clear old
  chapters.forEach((ch, index) => {
    const btn = document.createElement("button");
    btn.textContent = ch.title;
    btn.addEventListener("click", () => displayChapter(index));
    chaptersDiv.appendChild(btn);
  });
  // Add Characters button at the end
  const charBtn = document.createElement("button");
  charBtn.textContent = "Characters";
  charBtn.style.marginLeft = "10px";
  charBtn.addEventListener("click", showCharacterNetwork);
  chaptersDiv.appendChild(charBtn);
}

// --- Character co-occurrence network ---
function showCharacterNetwork() {
  // Hide chapter text and frequency
  container.innerHTML = "";
  if (freqDiv) freqDiv.innerHTML = "";
  // Hide sentiment, search bar, and custom header
  if (sentimentDiv) sentimentDiv.style.display = "none";
  if (searchInput) searchInput.style.display = "none";
  const customHeader = document.getElementById("custom-header");
  if (customHeader) customHeader.style.display = "none";
  let networkDiv = document.getElementById("character-network");
  if (!networkDiv) {
    networkDiv = document.createElement("div");
    networkDiv.id = "character-network";
    networkDiv.style.margin = "20px 0";
    chaptersDiv.parentNode.insertBefore(networkDiv, chaptersDiv.nextSibling);
  }
  // Analyze co-occurrences
  const characterList = [
    "Catherine", "Henry", "Eleanor", "Isabella", "John", "James", "Mrs. Morland", "Mr. Tilney", "General Tilney", "Mrs. Allen", "Mr. Allen", "Frederick", "Captain Tilney"
  ];
  const coOccurrences = getCoOccurrences(fullText, characterList);
  // Render heatmap and interactive list side by side
  networkDiv.innerHTML = `<div class='network-flex'>` +
    `<div class='network-heatmap'>` + renderNetworkGraph(coOccurrences, characterList) + `</div>` +
    `<div class='network-list'>` + renderCharacterList(coOccurrences, characterList) + `</div>` +
    `</div>`;
  setupCharacterListEvents(coOccurrences, characterList);
}

function renderCharacterList(matrix, characters) {
  let html = `<h3>Character Co-occurrence List</h3><ul style='list-style:none;padding:0;'>`;
  characters.forEach((char, i) => {
    html += `<li style='margin-bottom:8px;'><button class='char-toggle-btn' data-char-index='${i}' style='font-size:1em;padding:4px 10px;cursor:pointer;'>${char}</button>`;
    html += `<div class='char-list' id='char-list-${i}' style='display:none;margin-left:20px;margin-top:4px;'></div></li>`;
  });
  html += `</ul>`;
  return html;
}

function setupCharacterListEvents(matrix, characters) {
  var buttons = document.querySelectorAll('.char-toggle-btn');
  for (var b = 0; b < buttons.length; b++) {
    buttons[b].addEventListener('click', function() {
      var idx = parseInt(this.getAttribute('data-char-index'));
      var el = document.getElementById('char-list-' + idx);
      if (el.style.display === "none") {
        el.style.display = "block";
        if (!el.dataset.populated) {
          var mainChar = characters[idx];
          var pairs = [];
          for (var c = 0; c < characters.length; c++) {
            if (characters[c] !== mainChar) {
              var value = matrix[mainChar][characters[c]];
              if (value > 0) {
                pairs.push({ name: characters[c], value: value });
              }
            }
          }
          pairs.sort(function(a, b) { return b.value - a.value; });
          if (pairs.length) {
            var listHtml = '<ul style="list-style:none;padding:0;">';
            for (var p = 0; p < pairs.length; p++) {
              listHtml += '<li>' + pairs[p].name + ': <strong>' + pairs[p].value + '</strong></li>';
            }
            listHtml += '</ul>';
            el.innerHTML = listHtml;
          } else {
            el.innerHTML = '<em>No co-occurrences</em>';
          }
          el.dataset.populated = "true";
        }
      } else {
        el.style.display = "none";
      }
    });
  }
}

function getCoOccurrences(text, characters) {
  // Split text into paragraphs
  const paragraphs = text.split(/\n\s*\n/);
  // Build co-occurrence matrix
  const matrix = {};
  characters.forEach(a => {
    matrix[a] = {};
    characters.forEach(b => {
      matrix[a][b] = 0;
    });
  });
  paragraphs.forEach(p => {
    const found = characters.filter(name => new RegExp(`\\b${escapeRegExp(name)}\\b`, "i").test(p));
    for (let i = 0; i < found.length; i++) {
      for (let j = i + 1; j < found.length; j++) {
        matrix[found[i]][found[j]]++;
        matrix[found[j]][found[i]]++;
      }
    }
  });
  return matrix;
}

function renderNetworkGraph(matrix, characters) {
  // Heatmap visualization
  // Find max value for scaling
  let max = 0;
  characters.forEach(a => {
    characters.forEach(b => {
      if (matrix[a][b] > max) max = matrix[a][b];
    });
  });
  let html = `<h2>Character Co-occurrence Heatmap</h2><table style='border-collapse:collapse'><tr><th></th>`;
  characters.forEach(name => {
    html += `<th style='padding:4px;'>${name}</th>`;
  });
  html += `</tr>`;
  characters.forEach((a, i) => {
    html += `<tr><th style='padding:4px;'>${a}</th>`;
    characters.forEach((b, j) => {
      if (i === j) {
        // Diagonal: blacked out
        html += `<td style='width:32px;height:32px;background:black;border:1px solid #ccc;'></td>`;
      } else {
        const value = matrix[a][b];
        // Color intensity: white (0) to dark blue (max)
        const intensity = max ? Math.floor(255 - (value / max) * 200) : 255;
        const bgColor = `rgb(${intensity},${intensity},255)`;
        html += `<td style='width:32px;height:32px;text-align:center;background:${bgColor};border:1px solid #ccc;'>${value > 0 ? value : ''}</td>`;
      }
    });
    html += `</tr>`;
  });
  html += `</table>`;
  return html;
}
// --- Enable search (within current chapter) ---
function enableSearch() {
  searchInput.addEventListener("input", () => {
    const query = searchInput.value.trim();
    // Find current chapter index
    const currentIndex = chapters.findIndex(ch =>
      container.innerHTML.includes(ch.content.slice(0, 50))
    );
    if (!query) {
      container.innerHTML = chapters[currentIndex].content;
      if (freqDiv) freqDiv.innerHTML = "";
      return;
    }

    const regex = new RegExp(`(${query})`, "gi");
    const highlighted = chapters[currentIndex].content.replace(regex, `<mark>$1</mark>`);
    container.innerHTML = highlighted;

    // Calculate frequency
    const wordFreq = getWordFrequency(chapters[currentIndex].content, query);
    if (freqDiv) {
      freqDiv.innerHTML = `<strong>Frequency of "${query}":</strong> ${wordFreq}`;
    }
  });
}

// --- Word frequency helper ---
function getWordFrequency(text, word) {
  if (!word) return 0;
  const regex = new RegExp(`\\b${escapeRegExp(word)}\\b`, "gi");
  const matches = text.match(regex);
  return matches ? matches.length : 0;
}

function escapeRegExp(string) {
  return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// --- Setup frequency div ---
function setupFrequencyDiv() {
  if (!freqDiv) {
    freqDiv = document.createElement("div");
    freqDiv.id = "word-frequency";
    freqDiv.style.margin = "10px 0";
    container.parentNode.insertBefore(freqDiv, container.nextSibling);
  }
}

// --- Setup sentiment div ---
function setupSentimentDiv() {
  if (!sentimentDiv) {
    sentimentDiv = document.createElement("div");
    sentimentDiv.id = "sentiment-output";
    sentimentDiv.style.margin = "10px 0";
    // Insert below search box, above chapter text
    const searchBox = document.getElementById("search");
    searchBox.parentNode.insertBefore(sentimentDiv, searchBox.nextSibling);
  }
}

// --- Simple sentiment analysis ---
function getSentiment(text) {
  // Basic word-based approach
  const positiveWords = ["happy", "joy", "love", "delight", "pleasure", "good", "fortunate", "excellent", "positive", "fortunate", "correct", "superior"];
  const negativeWords = ["scream", "shout", "anger", "sad", "pain", "hate", "anger", "bad", "unfortunate", "poor", "negative", "wrong", "inferior", "terrible", "awful"];
  let score = 0;
  const words = text.toLowerCase().match(/\b\w+\b/g) || [];
  words.forEach(word => {
    if (positiveWords.includes(word)) score++;
    if (negativeWords.includes(word)) score--;
  });
  let label = "Neutral";
  if (score > 2) label = "Positive";
  else if (score < -2) label = "Negative";
  return { label, score };
}
