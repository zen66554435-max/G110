
"use strict";

const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];

const STORAGE_KEY = "zero-day-elite-topics-v3";

let topics = [];
let activeFilter = "الكل";
let searchQuery = "";
let sortMode = "new";

const initialTopics = [
  {
    id: "sample-1",
    author: "ZERO_DAY",
    title: "ما أفضل لغة برمجة لبناء المشاريع الكبيرة؟",
    category: "البرمجة",
    content: "شاركنا رأيك وتجربتك في لغات البرمجة وهندسة المشاريع الكبيرة.",
    likes: 18,
    liked: false,
    date: Date.now() - 3600000,
    demo: true
  },
  {
    id: "sample-2",
    author: "CyberDev",
    title: "أساسيات حماية تطبيقات الويب",
    category: "الأمن السيبراني",
    content: "مناقشة التحقق من المدخلات وإدارة الجلسات وحماية البيانات.",
    likes: 24,
    liked: false,
    date: Date.now() - 7200000,
    demo: true
  },
  {
    id: "sample-3",
    author: "WebMaster",
    title: "تصميم واجهات حديثة باستخدام React",
    category: "تطوير الويب",
    content: "ما أفضل الأدوات لإنشاء واجهات متجاوبة وسريعة؟",
    likes: 15,
    liked: false,
    date: Date.now() - 86400000,
    demo: true
  },
  {
    id: "sample-4",
    author: "NetExpert",
    title: "كيف نبدأ في تعلم أساسيات الشبكات؟",
    category: "الشبكات",
    content: "مصادر ومفاهيم أساسية للمبتدئين في الشبكات.",
    likes: 9,
    liked: false,
    date: Date.now() - 172800000,
    demo: true
  },
  {
    id: "sample-5",
    author: "AI_LAB",
    title: "الذكاء الاصطناعي في تطوير البرمجيات",
    category: "الذكاء الاصطناعي",
    content: "مناقشة أدوات الذكاء الاصطناعي ودورها في التطوير.",
    likes: 12,
    liked: false,
    date: Date.now() - 259200000,
    demo: true
  }
];

function showToast(message) {
  const toast = $("#toast");
  if (!toast) return;

  toast.textContent = message;
  toast.classList.add("show");

  clearTimeout(showToast.timer);

  showToast.timer = setTimeout(() => {
    toast.classList.remove("show");
  }, 2800);
}

function saveTopics() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(topics));
  } catch {
    showToast("تعذر حفظ المواضيع في المتصفح.");
  }
}

function loadTopics() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);

    if (saved !== null) {
      const parsed = JSON.parse(saved);

      if (Array.isArray(parsed)) {
        topics = parsed;
        return;
      }
    }
  } catch {
    console.warn("تعذر تحميل البيانات المحلية.");
  }

  topics = [...initialTopics];
  saveTopics();
}

function formatTime(timestamp) {
  const diff = Math.max(0, Date.now() - timestamp);
  const minutes = Math.floor(diff / 60000);

  if (minutes < 1) return "الآن";
  if (minutes < 60) return `منذ ${minutes} دقيقة`;

  const hours = Math.floor(minutes / 60);

  if (hours < 24) return `منذ ${hours} ساعة`;

  const days = Math.floor(hours / 24);

  if (days < 30) return `منذ ${days} يوم`;

  return new Date(timestamp).toLocaleDateString("ar");
}

// عرض المواضيع
function renderTopics() {
  const list = $("#topicList");
  if (!list) return;

  const filtered = topics.filter(topic => {
    const categoryMatch =
      activeFilter === "الكل" ||
      topic.category === activeFilter;

    const content = [
      topic.title,
      topic.content,
      topic.author,
      topic.category
    ].join(" ").toLowerCase();

    return categoryMatch && content.includes(searchQuery);
  });

  filtered.sort((a, b) =>
    sortMode === "new"
      ? b.date - a.date
      : a.date - b.date
  );

  list.innerHTML = "";

  filtered.forEach(topic => {
    const card = document.createElement("article");
    card.className = "topic-card";

    const avatar = document.createElement("div");
    avatar.className = "topic-avatar";
    avatar.textContent = topic.author.slice(0, 1).toUpperCase();

    const main = document.createElement("div");
    main.className = "topic-main";

    const meta = document.createElement("div");
    meta.className = "topic-meta";

    const tag = document.createElement("span");
    tag.className = "topic-tag";
    tag.textContent = topic.category;

    const author = document.createElement("span");
    author.textContent = topic.author;

    const time = document.createElement("span");
    time.textContent = formatTime(topic.date);

    meta.append(tag, author, time);

    const title = document.createElement("h3");
    title.textContent = topic.title;

    const content = document.createElement("p");
    content.textContent = topic.content;

    const actions = document.createElement("div");
    actions.className = "topic-actions";

    const like = document.createElement("button");
    like.className = topic.liked ? "liked" : "";
    like.textContent = `♡ ${topic.likes} إعجاب`;
    like.dataset.action = "like";
    like.dataset.id = topic.id;

    const read = document.createElement("button");
    read.textContent = "قراءة الموضوع ←";
    read.dataset.action = "read";
    read.dataset.id = topic.id;

    actions.append(like, read);
    main.append(meta, title, content, actions);
    card.append(avatar, main);

    list.append(card);
  });

  const empty = $("#emptyState");

  if (empty) {
    empty.classList.toggle("hidden", filtered.length !== 0);
  }

  const count = $("#visibleCount");

  if (count) {
    count.textContent = `عرض ${filtered.length} من ${topics.length} موضوع`;
  }

  const topicCount = $("#topicCount");

  if (topicCount) {
    const customTopics = topics.filter(t => !t.demo).length;
    topicCount.textContent = 64 + customTopics;
  }
}

// تصفية الأقسام
function setFilter(category) {
  activeFilter = category;

  $$(".filter").forEach(button => {
    button.classList.toggle(
      "active",
      button.dataset.filter === category
    );
  });

  renderTopics();
}

$$(".filter").forEach(button => {
  button.addEventListener("click", () => {
    setFilter(button.dataset.filter);
  });
});

$$(".category-card").forEach(card => {
  card.addEventListener("click", () => {
    setFilter(card.dataset.category);

    $("#topics")?.scrollIntoView({
      behavior: "smooth"
    });
  });
});

// البحث
function performSearch() {
  searchQuery = $("#searchInput").value.trim().toLowerCase();
  renderTopics();
}

$("#searchButton")?.addEventListener("click", performSearch);

$("#searchInput")?.addEventListener("input", performSearch);

$("#searchInput")?.addEventListener("keydown", event => {
  if (event.key === "Enter") performSearch();
});

// الترتيب
$("#sortSelect")?.addEventListener("change", event => {
  sortMode = event.target.value;
  renderTopics();
});

// إعادة ضبط البحث
$("#resetFilters")?.addEventListener("click", () => {
  $("#searchInput").value = "";
  $("#sortSelect").value = "new";

  searchQuery = "";
  sortMode = "new";

  setFilter("الكل");
  showToast("تمت إعادة ضبط البحث.");
});

// الإعجاب وقراءة الموضوع
$("#topicList")?.addEventListener("click", event => {
  const button = event.target.closest("[data-action]");
  if (!button) return;

  const topic = topics.find(
    item => item.id === button.dataset.id
  );

  if (!topic) return;

  if (button.dataset.action === "like") {
    topic.liked = !topic.liked;
    topic.likes += topic.liked ? 1 : -1;

    saveTopics();
    renderTopics();
  }

  if (button.dataset.action === "read") {
    openTopic(topic);
  }
});

// نافذة قراءة الموضوع
function openTopic(topic) {
  const dialog = document.createElement("dialog");
  dialog.className = "modal";

  const box = document.createElement("div");
  box.className = "modal-content";

  const close = document.createElement("button");
  close.className = "modal-close";
  close.type = "button";
  close.textContent = "×";

  close.addEventListener("click", () => dialog.close());

  const category = document.createElement("span");
  category.className = "section-kicker";
  category.textContent = topic.category;

  const title = document.createElement("h2");
  title.textContent = topic.title;

  const author = document.createElement("p");
  author.textContent =
    `بواسطة ${topic.author} • ${formatTime(topic.date)}`;

  const content = document.createElement("p");
  content.textContent = topic.content;
  content.style.marginTop = "20px";
  content.style.lineHeight = "2.2";
  content.style.whiteSpace = "pre-wrap";

  box.append(close, category, title, author, content);
  dialog.append(box);
  document.body.append(dialog);

  dialog.addEventListener("click", event => {
    if (event.target === dialog) dialog.close();
  });

  dialog.addEventListener("close", () => dialog.remove());

  dialog.showModal();
}

// فتح النوافذ
$$("[data-open]").forEach(button => {
  button.addEventListener("click", () => {
    const dialog = document.getElementById(button.dataset.open);
    if (dialog) dialog.showModal();
  });
});

// إغلاق النوافذ
$$(".modal-close").forEach(button => {
  button.addEventListener("click", () => {
    button.closest("dialog")?.close();
  });
});

$$("dialog").forEach(dialog => {
  dialog.addEventListener("click", event => {
    if (event.target === dialog) dialog.close();
  });
});

// تسجيل الدخول والتسجيل التجريبي
$$(".demo-form").forEach(form => {
  form.addEventListener("submit", event => {
    event.preventDefault();

    form.reset();
    form.closest("dialog").close();

    showToast("هذه نسخة تجريبية. لم يتم إنشاء حساب فعلي.");
  });
});

// إنشاء موضوع
$("#topicForm")?.addEventListener("submit", event => {
  event.preventDefault();

  const author = $("#authorInput").value.trim();
  const title = $("#titleInput").value.trim();
  const category = $("#categoryInput").value;
  const content = $("#contentInput").value.trim();

  if (
    author.length < 2 ||
    title.length < 3 ||
    content.length < 5
  ) {
    showToast("يرجى التأكد من صحة البيانات.");
    return;
  }

  const topic = {
    id: crypto.randomUUID(),
    author,
    title,
    category,
    content,
    likes: 0,
    liked: false,
    date: Date.now(),
    demo: false
  };

  topics.push(topic);
  saveTopics();

  $("#topicForm").reset();
  $("#newTopic").close();

  $("#searchInput").value = "";
  $("#sortSelect").value = "new";

  searchQuery = "";
  sortMode = "new";

  setFilter("الكل");

  $("#topics").scrollIntoView({
    behavior: "smooth"
  });

  showToast("تمت إضافة الموضوع إلى معاينة هذا المتصفح.");
});

// القائمة المتنقلة
$("#mobileMenu")?.addEventListener("click", () => {
  const nav = $("#nav");
  const opened = nav.classList.toggle("open");

  $("#mobileMenu").textContent = opened ? "×" : "☰";
});

$$(".nav-link").forEach(link => {
  link.addEventListener("click", () => {
    $("#nav").classList.remove("open");
    $("#mobileMenu").textContent = "☰";
  });
});

// مراقبة الأقسام
if ("IntersectionObserver" in window) {
  const navObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;

      $$(".nav-link").forEach(link => {
        link.classList.toggle(
          "active",
          link.getAttribute("href") === `#${entry.target.id}`
        );
      });
    });
  }, { threshold: 0.35 });

  ["home", "categories", "topics", "about"].forEach(id => {
    const section = document.getElementById(id);
    if (section) navObserver.observe(section);
  });

  const revealObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add("visible");
        revealObserver.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });

  $$(".reveal").forEach(element => revealObserver.observe(element));
} else {
  $$(".reveal").forEach(element => element.classList.add("visible"));
}

// خلفية الجسيمات المتحركة
const canvas = $("#particles");
const ctx = canvas?.getContext("2d");

let particles = [];
let width = 0;
let height = 0;
let animationFrame = 0;

function resizeCanvas() {
  if (!canvas || !ctx) return;

  const ratio = Math.min(window.devicePixelRatio || 1, 2);

  width = window.innerWidth;
  height = window.innerHeight;

  canvas.width = width * ratio;
  canvas.height = height * ratio;

  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);

  const amount = Math.min(65, Math.floor(width / 18));

  particles = Array.from({ length: amount }, () => ({
    x: Math.random() * width,
    y: Math.random() * height,
    size: Math.random() * 1.7 + 0.4,
    speed: Math.random() * 0.35 + 0.1,
    opacity: Math.random() * 0.5 + 0.1
  }));
}

function animateParticles() {
  if (!ctx) return;

  ctx.clearRect(0, 0, width, height);

  particles.forEach((particle, index) => {
    particle.y -= particle.speed;

    if (particle.y < -5) {
      particle.y = height + 5;
      particle.x = Math.random() * width;
    }

    ctx.beginPath();
    ctx.arc(
      particle.x,
      particle.y,
      particle.size,
      0,
      Math.PI * 2
    );

    ctx.fillStyle = `rgba(40,155,255,${particle.opacity})`;
    ctx.fill();

    for (let i = index + 1; i < particles.length; i++) {
      const other = particles[i];

      const dx = particle.x - other.x;
      const dy = particle.y - other.y;
      const distance = Math.sqrt(dx * dx + dy * dy);

      if (distance < 95) {
        ctx.beginPath();
        ctx.moveTo(particle.x, particle.y);
        ctx.lineTo(other.x, other.y);

        ctx.strokeStyle =
          `rgba(0,140,255,${0.10 * (1 - distance / 95)})`;

        ctx.lineWidth = 0.6;
        ctx.stroke();
      }
    }
  });

  animationFrame = requestAnimationFrame(animateParticles);
}

const reducedMotion = window.matchMedia(
  "(prefers-reduced-motion: reduce)"
);

function startParticleAnimation() {
  cancelAnimationFrame(animationFrame);

  if (!ctx) return;

  if (reducedMotion.matches) {
    ctx.clearRect(0, 0, width, height);
    return;
  }

  animateParticles();
}

window.addEventListener("resize", resizeCanvas);

if (reducedMotion.addEventListener) {
  reducedMotion.addEventListener("change", startParticleAnimation);
}

// تأثير الهيدر
window.addEventListener("scroll", () => {
  const header = $("#header");

  if (!header) return;

  header.style.boxShadow =
    window.scrollY > 30
      ? "0 10px 35px rgba(0,0,0,.25)"
      : "none";
}, { passive: true });

// بدء الموقع
loadTopics();
renderTopics();
resizeCanvas();
startParticleAnimation();

window.addEventListener("load", () => {
  setTimeout(() => {
    $("#loader")?.classList.add("done");
  }, 500);
});

console.log("ZERO DAY ELITE 3.0 initialized.");
