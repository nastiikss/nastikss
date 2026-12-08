(function () {
  'use strict';

  var $ = function (selector, context) { return (context || document).querySelector(selector); };
  var $$ = function (selector, context) { return Array.prototype.slice.call((context || document).querySelectorAll(selector)); };

  var TOPICS = ['12', '13', '15', '17', '18', '23', '24', '25', '26', '27'];
  var THEME_KEY = 'han-srs12:theme';
  var READ_KEY = 'han-srs12:read';
  var LIKE_KEY = 'han-srs12:likes';

  function readJSON(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (error) {
      return fallback;
    }
  }

  function writeJSON(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (error) { /* storage disabled */ }
  }

  /* Theme */
  var root = document.documentElement;
  var themeToggle = $('#theme-toggle');

  function applyTheme(theme) {
    root.dataset.theme = theme;
    if (!themeToggle) return;
    var dark = theme === 'dark';
    themeToggle.setAttribute('aria-pressed', String(dark));
    themeToggle.setAttribute('aria-label', dark ? 'Включить светлую тему' : 'Включить тёмную тему');
  }

  applyTheme(root.dataset.theme === 'dark' ? 'dark' : 'light');

  if (themeToggle) {
    themeToggle.addEventListener('click', function () {
      var next = root.dataset.theme === 'dark' ? 'light' : 'dark';
      applyTheme(next);
      try { localStorage.setItem(THEME_KEY, next); } catch (error) { /* ignore */ }
    });
  }

  /* Mobile navigation */
  var menuToggle = $('#menu-toggle');
  var siteNav = $('#site-nav');

  function closeMenu() {
    if (!siteNav || !menuToggle) return;
    siteNav.classList.remove('is-open');
    menuToggle.setAttribute('aria-expanded', 'false');
    menuToggle.setAttribute('aria-label', 'Открыть меню');
  }

  if (menuToggle && siteNav) {
    menuToggle.addEventListener('click', function () {
      var open = !siteNav.classList.contains('is-open');
      siteNav.classList.toggle('is-open', open);
      menuToggle.setAttribute('aria-expanded', String(open));
      menuToggle.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
    });

    $$('a', siteNav).forEach(function (link) { link.addEventListener('click', closeMenu); });

    document.addEventListener('click', function (event) {
      if (!siteNav.classList.contains('is-open')) return;
      if (siteNav.contains(event.target) || menuToggle.contains(event.target)) return;
      closeMenu();
    });

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') closeMenu();
    });

    window.addEventListener('resize', function () {
      if (window.innerWidth > 820) closeMenu();
    });
  }

  /* Scroll progress and back to top */
  var progressBar = $('#scroll-progress-bar');
  var header = $('#site-header');
  var toTop = $('#to-top');
  var ticking = false;

  function onScroll() {
    var doc = document.documentElement;
    var max = doc.scrollHeight - window.innerHeight;
    var ratio = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;

    if (progressBar) progressBar.style.width = (ratio * 100).toFixed(2) + '%';
    if (header) header.classList.toggle('is-scrolled', window.scrollY > 8);
    if (toTop) toTop.classList.toggle('is-visible', window.scrollY > 520);
    ticking = false;
  }

  function requestScroll() {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(onScroll);
  }

  window.addEventListener('scroll', requestScroll, { passive: true });
  window.addEventListener('resize', requestScroll);
  onScroll();

  if (toTop) {
    toTop.addEventListener('click', function () {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  /* Reading progress */
  var readSet = new Set(readJSON(READ_KEY, []));
  var readButtons = $$('.read-btn');
  var articles = $$('.topic');
  var tocItems = $$('#toc-list li');
  var cards = $$('.topic-card');
  var readCount = $('#read-count');
  var tocPercent = $('#toc-progress-value');
  var tocMeter = $('#toc-meter');

  function renderReadState() {
    readButtons.forEach(function (button) {
      var id = button.getAttribute('data-read');
      var done = readSet.has(id);
      button.setAttribute('aria-pressed', String(done));
      button.textContent = done ? 'Прочитано' : 'Отметить прочитанной';
    });

    articles.forEach(function (article) {
      article.classList.toggle('is-read', readSet.has(article.getAttribute('data-topic')));
    });

    tocItems.forEach(function (item) {
      item.classList.toggle('is-read', readSet.has(item.getAttribute('data-toc')));
    });

    cards.forEach(function (card) {
      var id = (card.getAttribute('href') || '').replace('#tema-', '');
      card.classList.toggle('is-read', readSet.has(id));
    });

    var percent = Math.round((readSet.size / TOPICS.length) * 100);
    if (readCount) readCount.textContent = String(readSet.size);
    if (tocPercent) tocPercent.textContent = percent + '%';
    if (tocMeter) tocMeter.style.width = percent + '%';
  }

  function setRead(id, done) {
    if (done) readSet.add(id); else readSet.delete(id);
    writeJSON(READ_KEY, Array.from(readSet));
    renderReadState();
  }

  readButtons.forEach(function (button) {
    button.addEventListener('click', function () {
      var id = button.getAttribute('data-read');
      setRead(id, !readSet.has(id));
    });
  });

  renderReadState();

  if ('IntersectionObserver' in window) {
    var autoTimers = new Map();
    var readObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        var id = entry.target.getAttribute('data-topic');
        if (entry.isIntersecting && !readSet.has(id) && document.visibilityState === 'visible') {
          if (!autoTimers.has(id)) {
            autoTimers.set(id, window.setTimeout(function () {
              autoTimers.delete(id);
              if (!readSet.has(id)) setRead(id, true);
            }, 3200));
          }
        } else if (autoTimers.has(id)) {
          window.clearTimeout(autoTimers.get(id));
          autoTimers.delete(id);
        }
      });
    }, { threshold: 0.55 });

    articles.forEach(function (article) { readObserver.observe(article); });
  }

  /* Likes */
  var likeData = readJSON(LIKE_KEY, { liked: [], counts: {} });
  likeData.liked = Array.isArray(likeData.liked) ? likeData.liked : [];
  likeData.counts = likeData.counts && typeof likeData.counts === 'object' ? likeData.counts : {};

  function renderLikes() {
    $$('.like-btn').forEach(function (button) {
      var id = button.getAttribute('data-like');
      var liked = likeData.liked.indexOf(id) !== -1;
      var count = Number(likeData.counts[id] || 0);
      var countNode = $('.like-count', button);
      if (countNode) countNode.textContent = String(count);
      button.setAttribute('aria-pressed', String(liked));
      button.setAttribute('aria-label', (liked ? 'Убрать лайк у темы ' : 'Поставить лайк теме ') + id);
    });
  }

  $$('.like-btn').forEach(function (button) {
    button.addEventListener('click', function () {
      var id = button.getAttribute('data-like');
      var index = likeData.liked.indexOf(id);
      var count = Number(likeData.counts[id] || 0);

      if (index === -1) {
        likeData.liked.push(id);
        likeData.counts[id] = count + 1;
      } else {
        likeData.liked.splice(index, 1);
        likeData.counts[id] = Math.max(0, count - 1);
      }

      writeJSON(LIKE_KEY, likeData);
      renderLikes();
      button.classList.remove('is-pop');
      void button.offsetWidth;
      button.classList.add('is-pop');
    });
  });

  renderLikes();

  /* Accordions */
  $$('[data-accordion] .acc-btn').forEach(function (button) {
    button.addEventListener('click', function () {
      var panel = document.getElementById(button.getAttribute('aria-controls'));
      if (!panel) return;
      var open = button.getAttribute('aria-expanded') === 'true';
      button.setAttribute('aria-expanded', String(!open));
      panel.hidden = open;
    });
  });

  /* Tabs */
  $$('[data-tabs]').forEach(function (tabs) {
    var buttons = $$('.tab-btn', tabs);
    var panels = $$('.tab-panel', tabs);

    function activate(index, focus) {
      buttons.forEach(function (button, i) {
        var active = i === index;
        button.classList.toggle('is-active', active);
        button.setAttribute('aria-selected', String(active));
        button.tabIndex = active ? 0 : -1;
        if (panels[i]) panels[i].hidden = !active;
      });
      if (focus && buttons[index]) buttons[index].focus();
    }

    buttons.forEach(function (button, index) {
      button.addEventListener('click', function () { activate(index, false); });
      button.addEventListener('keydown', function (event) {
        var next = null;
        if (event.key === 'ArrowRight') next = (index + 1) % buttons.length;
        else if (event.key === 'ArrowLeft') next = (index - 1 + buttons.length) % buttons.length;
        else if (event.key === 'Home') next = 0;
        else if (event.key === 'End') next = buttons.length - 1;
        if (next !== null) {
          event.preventDefault();
          activate(next, true);
        }
      });
    });
  });

  /* Search and filters */
  var searchInput = $('#topic-search');
  var searchClear = $('#search-clear');
  var filterButtons = $$('.filter');
  var resultCount = $('#result-count');
  var emptyState = $('#empty-state');
  var resetSearch = $('#reset-search');
  var activeFilter = 'all';

  function normalize(value) {
    return (value || '').toLowerCase().replace(/ё/g, 'е').trim();
  }

  function applyFilters() {
    var query = normalize(searchInput ? searchInput.value : '');
    var shown = 0;

    cards.forEach(function (card) {
      var haystack = normalize(card.getAttribute('data-search') + ' ' + card.textContent);
      var category = card.getAttribute('data-category');
      var visible = (activeFilter === 'all' || category === activeFilter) && (!query || haystack.indexOf(query) !== -1);
      card.hidden = !visible;
      if (visible) shown += 1;
    });

    if (resultCount) resultCount.textContent = 'Показано ' + shown + ' из ' + cards.length;
    if (emptyState) emptyState.hidden = shown !== 0;
    if (searchClear) searchClear.hidden = !query;
  }

  if (searchInput) {
    searchInput.addEventListener('input', applyFilters);
    searchInput.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') {
        searchInput.value = '';
        applyFilters();
      }
    });
  }

  if (searchClear) {
    searchClear.addEventListener('click', function () {
      if (searchInput) {
        searchInput.value = '';
        searchInput.focus();
      }
      applyFilters();
    });
  }

  filterButtons.forEach(function (button) {
    button.addEventListener('click', function () {
      activeFilter = button.getAttribute('data-filter') || 'all';
      filterButtons.forEach(function (item) {
        var active = item === button;
        item.classList.toggle('is-active', active);
        item.setAttribute('aria-pressed', String(active));
      });
      applyFilters();
    });
  });

  if (resetSearch) {
    resetSearch.addEventListener('click', function () {
      if (searchInput) searchInput.value = '';
      activeFilter = 'all';
      filterButtons.forEach(function (item) {
        var active = item.getAttribute('data-filter') === 'all';
        item.classList.toggle('is-active', active);
        item.setAttribute('aria-pressed', String(active));
      });
      applyFilters();
    });
  }

  applyFilters();

  /* Table of contents scroll spy */
  if ('IntersectionObserver' in window && tocItems.length) {
    var tocObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        var id = entry.target.getAttribute('data-topic');
        tocItems.forEach(function (item) {
          item.classList.toggle('is-active', item.getAttribute('data-toc') === id);
        });
      });
    }, { rootMargin: '-25% 0px -60% 0px', threshold: 0 });

    articles.forEach(function (article) { tocObserver.observe(article); });
  }

  /* Image lightbox */
  var lightbox = $('#lightbox');
  var lightboxImg = $('#lightbox-img');
  var lightboxCaption = $('#lightbox-caption');
  var lightboxClose = $('#lightbox-close');

  if (lightbox && lightboxImg && lightboxCaption) {
    $$('[data-lightbox]').forEach(function (trigger) {
      trigger.addEventListener('click', function () {
        var full = trigger.getAttribute('data-full');
        var img = $('img', trigger);
        lightboxImg.src = full;
        lightboxImg.alt = img ? img.alt : 'Изображение темы';
        lightboxCaption.textContent = trigger.getAttribute('data-caption') || '';
        lightbox.showModal();
      });
    });

    function closeLightbox() {
      if (lightbox.open) lightbox.close();
    }

    if (lightboxClose) lightboxClose.addEventListener('click', closeLightbox);
    lightbox.addEventListener('click', function (event) {
      if (event.target === lightbox) closeLightbox();
    });
    lightbox.addEventListener('close', function () {
      lightboxImg.removeAttribute('src');
      lightboxImg.alt = '';
      lightboxCaption.textContent = '';
    });
  }

  /* Feedback form */
  var form = $('#feedback-form');
  var status = $('#form-status');
  var messageInput = $('#f-message');
  var charCount = $('#msg-count');

  if (messageInput) {
    messageInput.setAttribute('maxlength', '600');
    messageInput.addEventListener('input', function () {
      if (charCount) charCount.textContent = messageInput.value.length + ' / 600';
    });
  }

  function errorNode(name) { return document.getElementById('err-' + name); }

  function showError(field, message) {
    var node = errorNode(field.name);
    if (!node) return;
    node.textContent = message;
    field.setAttribute('aria-invalid', message ? 'true' : 'false');
  }

  function validateField(field) {
    var value = field.type === 'checkbox' ? field.checked : field.value.trim();

    if (field.name === 'name') {
      if (!value || value.length < 2) {
        showError(field, 'Введите имя — не менее 2 символов.');
        return false;
      }
    }
    if (field.name === 'email') {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value)) {
        showError(field, 'Введите корректный адрес: name@example.com.');
        return false;
      }
    }
    if (field.name === 'topic' && !value) {
      showError(field, 'Выберите тему отзыва.');
      return false;
    }
    if (field.name === 'message') {
      if (value.length < 10) {
        showError(field, 'Сообщение должно содержать не менее 10 символов.');
        return false;
      }
      if (value.length > 600) {
        showError(field, 'Сократите сообщение до 600 символов.');
        return false;
      }
    }
    if (field.name === 'consent' && !value) {
      showError(field, 'Подтвердите согласие на обработку данных.');
      return false;
    }

    showError(field, '');
    return true;
  }

  if (form) {
    var fields = $$('input, select, textarea', form).filter(function (field) {
      return field.name && field.type !== 'submit';
    });

    fields.forEach(function (field) {
      var eventName = field.tagName === 'SELECT' || field.type === 'checkbox' ? 'change' : 'blur';
      field.addEventListener(eventName, function () { validateField(field); });
      field.addEventListener('input', function () {
        if (field.getAttribute('aria-invalid') === 'true') validateField(field);
      });
    });

    form.addEventListener('submit', function (event) {
      event.preventDefault();
      var invalid = null;
      fields.forEach(function (field) {
        if (!validateField(field) && !invalid) invalid = field;
      });

      if (invalid) {
        if (status) {
          status.hidden = true;
          status.classList.remove('is-error');
        }
        invalid.focus();
        return;
      }

      var name = ($('#f-name') || {}).value ? $('#f-name').value.trim() : 'гость';
      var topicField = $('#f-topic');
      var topicLabel = topicField && topicField.selectedIndex >= 0
        ? topicField.options[topicField.selectedIndex].textContent
        : 'общая тема';

      if (status) {
        status.hidden = false;
        status.classList.remove('is-error');
        status.textContent = 'Спасибо, ' + name + '! Отзыв «' + topicLabel + '» принят. Это демонстрационная форма — данные остались в браузере.';
      }

      form.reset();
      fields.forEach(function (field) { showError(field, ''); });
      if (charCount) charCount.textContent = '0 / 600';
    });
  }

  /* Reveal on scroll */
  var revealItems = $$('.reveal');
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (!('IntersectionObserver' in window) || reduceMotion) {
    revealItems.forEach(function (item) { item.classList.add('is-visible'); });
  } else {
    var revealObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          revealObserver.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12 });
    revealItems.forEach(function (item) { revealObserver.observe(item); });
  }
})();
