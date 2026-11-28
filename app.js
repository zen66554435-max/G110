
const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];

const toast = (message) => {
  const element = $("#toast");
  element.textContent = message;
  element.classList.add("show");

  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => {
    element.classList.remove("show");
  }, 2600);
};

// Mobile navigation
$("#menuToggle").addEventListener("click", () => {
  $("#navigation").classList.toggle("open");
});

$$("nav a").forEach(link => {
  link.addEventListener("click", () => {
    $("#navigation").classList.remove("open");
  });
});

// Dialog controls
$$("[data-modal]").forEach(button => {
  button.addEventListener("click", () => {
    const dialog = document.getElementById(button.dataset.modal);
    dialog.showModal();
  });
});

$$(".close").forEach(button => {
  button.addEventListener("click", () => {
    button.closest("dialog").close();
  });
});

$$("[data-dismiss]").forEach(button => {
  button.addEventListener("click", () => {
    button.closest("dialog").close();
  });
});

// Close modal when clicking outside
$$("dialog").forEach(dialog => {
  dialog.addEventListener("click", event => {
    if (event.target === dialog) {
      dialog.close();
    }
  });
});

// Demo login and registration
["loginModal", "registerModal"].forEach(id => {
  const form = document.querySelector(`#${id} form`);

  form.addEventListener("submit", event => {
    event.preventDefault();
    document.getElementById(id).close();

    form.reset();

    toast("هذه معاينة فقط. لم يتم إرسال أي بيانات.");
  });
});

// Category filtering
let activeCategory = "الكل";

function filterPosts() {
  const search = $("#searchInput").value
    .trim()
    .toLowerCase();

  let visible = 0;

  $$(".post-card").forEach(post => {
    const category = post.dataset.category;

    const matchesCategory =
      activeCategory === "الكل" ||
      category === activeCategory;

    const matchesSearch =
      post.textContent.toLowerCase().includes(search);

    const show = matchesCategory && matchesSearch;

    post.classList.toggle("filtered-out", !show);

    if (show) visible++;
  });

  $("#emptySearch").classList.toggle("hidden", visible > 0);
}

$$(".filter").forEach(button => {
  button.addEventListener("click", () => {
    activeCategory = button.dataset.filter;

    $$(".filter").forEach(item => {
      item.classList.toggle("active", item === button);
    });

    filterPosts();
  });
});

$("#searchBtn").addEventListener("click", filterPosts);

$("#searchInput").addEventListener("input", filterPosts);

$("#searchInput").addEventListener("keydown", event => {
  if (event.key === "Enter") filterPosts();
});

// Category cards
$$(".category-card").forEach(card => {
  card.addEventListener("click", () => {
    activeCategory = card.dataset.category;

    $$(".filter").forEach(button => {
      button.classList.toggle(
        "active",
        button.dataset.filter === activeCategory
      );
    });

    $$(".category-card").forEach(item => {
      item.classList.toggle("selected", item === card);
    });

    $("#discussions").scrollIntoView({
      behavior: "smooth"
    });

    filterPosts();
    toast("القسم المحدد: " + activeCategory);
  });
});

// Demo new topic
$("#demoPostForm").addEventListener("submit", event => {
  event.preventDefault();

  const title = $("#demoTitle").value.trim();
  const content = $("#demoContent").value.trim();
  const category = $("#demoCategory").value;

  if (title.length < 3 || content.length < 5) {
    toast("يرجى إدخال بيانات صحيحة");
    return;
  }

  const card = document.createElement("article");
  card.className = "post-card";
  card.dataset.category = category;

  const meta = document.createElement("div");
  meta.className = "post-meta";

  const tag = document.createElement("span");
  tag.className = "tag";
  tag.textContent = category;

  const author = document.createElement("span");
  author.textContent = "زائر تجريبي";

  const time = document.createElement("span");
  time.textContent = "الآن";

  meta.append(tag, author, time);

  const heading = document.createElement("h3");
  heading.textContent = title;

  const paragraph = document.createElement("p");
  paragraph.textContent = content;

  const footer = document.createElement("div");
  footer.className = "post-footer";

  const info = document.createElement("span");
  info.textContent = "♡ 0 إعجاب";

  const comments = document.createElement("span");
  comments.textContent = "◌ 0 تعليق";

  footer.append(info, comments);

  card.append(meta, heading, paragraph, footer);

  $("#posts").prepend(card);

  $("#demoPostForm").reset();
  $("#postModal").close();

  activeCategory = "الكل";

  $$(".filter").forEach(button => {
    button.classList.toggle(
      "active",
      button.dataset.filter === "الكل"
    );
  });

  $$(".category-card").forEach(item => {
    item.classList.remove("selected");
  });

  filterPosts();

  toast("تمت إضافة الموضوع إلى المعاينة");
});

// Demo read more
$("#posts").addEventListener("click", event => {
  const button = event.target.closest(".read-more");

  if (!button) return;

  const post = button.closest(".post-card");
  const title = post.querySelector("h3").textContent;
  const content = post.querySelector("p").textContent;

  const dialog = document.createElement("dialog");
  dialog.className = "modal";

  const box = document.createElement("div");
  box.className = "modal-box";

  const close = document.createElement("button");
  close.className = "close";
  close.textContent = "×";
  close.setAttribute("aria-label", "إغلاق");

  close.addEventListener("click", () => dialog.close());

  const heading = document.createElement("h2");
  heading.textContent = title;

  const paragraph = document.createElement("p");
  paragraph.textContent = content;

  const note = document.createElement("small");
  note.textContent = "عرض تجريبي للموضوع";

  box.append(close, heading, paragraph, note);
  dialog.append(box);
  document.body.append(dialog);

  dialog.addEventListener("close", () => dialog.remove());

  dialog.showModal();
});

console.log("ZERO DAY Preview Loaded Successfully");
