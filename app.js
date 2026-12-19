(() => {
  'use strict';
  const grid = document.querySelector('#skin-grid');
  const count = document.querySelector('#skin-count');
  const emptyState = document.querySelector('#empty-state');
  const emptyMessage = document.querySelector('#empty-message');
  const retry = document.querySelector('#retry');
  const search = document.querySelector('#search');
  const themeToggle = document.querySelector('#theme-toggle');
  const detailDialog = document.querySelector('#detail-dialog');
  const languagePicker = document.querySelector('#language-picker');
  const languageToggle = document.querySelector('#language-toggle');
  const languageMenu = document.querySelector('#language-menu');
  const languageOptions = [...languageMenu.querySelectorAll('[data-language]')];
  const messages = window.shopTranslations;
  const languageCodes = { vi: 'VI', 'zh-CN': '简体', 'zh-TW': '繁體', th: 'ไทย', id: 'ID', en: 'EN' };
  let language = 'vi';
  try {
    const saved = localStorage.getItem('shop-language');
    if (Object.hasOwn(messages, saved)) language = saved;
  } catch {}
  let heroes = [];
  let themeChanging = false;
  let catalogState = 'loading';
  let currentMod = null;
  const normalize = (value) => String(value).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').toLocaleLowerCase('vi');
  const titleCase = (value) => String(value).toLocaleLowerCase('vi').replace(/(^|[\s•—-])\p{L}/gu, (letter) => letter.toLocaleUpperCase('vi'));

  function t(key, values = {}) {
    const params = {
      suffix: values.count === 1 ? '' : 's', heroSuffix: values.heroes === 1 ? '' : 'es',
      skinSuffix: values.skins === 1 ? '' : 's', ...values
    };
    return (messages[language][key] || messages.vi[key]).replace(/\{(\w+)\}/g, (_, name) => String(params[name] ?? ''));
  }

  function platformText(mod) {
    return safeLink(mod.link_android) ? 'Android' : t('noLink');
  }

  function describeMod(mod) {
    if (mod.description && (language === 'vi' || !/^File MOD .+ dành cho Android\.$/u.test(mod.description))) return mod.description;
    const values = { hero: titleCase(mod.hero), skin: titleCase(mod.skin), platform: 'Android' };
    return t(safeLink(mod.link_android) ? 'modDescription' : 'skinDescription', values);
  }

  function syncLanguage() {
    document.documentElement.lang = language;
    document.querySelector('meta[name="description"]').content = t('metaDescription');
    document.querySelectorAll('[data-i18n]').forEach((element) => { element.textContent = t(element.dataset.i18n); });
    search.placeholder = t('searchPlaceholder');
    search.setAttribute('aria-label', t('searchLabel'));
    grid.setAttribute('aria-label', t('listLabel'));
    document.querySelector('.quick-bar nav').setAttribute('aria-label', t('communityLinks'));
    document.querySelector('#close-detail').setAttribute('aria-label', t('closeDetails'));
    document.querySelector('#language-current').textContent = languageCodes[language];
    document.querySelector('#language-flag').src = `assets/flags/${language}.svg`;
    languageToggle.setAttribute('aria-label', `${t('language')}: ${languageOptions.find((option) => option.dataset.language === language).textContent.trim()}`);
    languageToggle.title = t('language');
    languageMenu.setAttribute('aria-label', t('language'));
    languageOptions.forEach((option) => option.setAttribute('aria-selected', String(option.dataset.language === language)));
    heroes.forEach((hero) => {
      hero.skinGrid.setAttribute('aria-label', t('skinsOf', { hero: titleCase(hero.name) }));
      hero.entries.forEach((entry) => {
        const values = { hero: titleCase(hero.name), skin: titleCase(entry.mod.skin) };
        entry.card.querySelector('.skin-preview').setAttribute('aria-label', t('viewSkin', values));
        entry.card.querySelector('.download').setAttribute('aria-label', t('viewDetails', values));
        entry.card.querySelector('.platform').textContent = platformText(entry.mod);
      });
    });
    syncTheme();
    if (catalogState === 'ready') filterSkins();
    else {
      count.textContent = t(catalogState === 'error' ? 'loadFailed' : 'loading');
      if (catalogState === 'error') emptyMessage.textContent = t(location.protocol === 'file:' ? 'localFileError' : 'indexLoadError');
    }
    if (currentMod && detailDialog.open) renderDetail(currentMod);
  }

  function closeLanguageMenu(restoreFocus = false) {
    languageMenu.hidden = true;
    languageToggle.setAttribute('aria-expanded', 'false');
    if (restoreFocus) languageToggle.focus({ preventScroll: true });
  }

  function openLanguageMenu() {
    languageMenu.hidden = false;
    languageToggle.setAttribute('aria-expanded', 'true');
    languageOptions.find((option) => option.dataset.language === language).focus({ preventScroll: true });
  }

  function syncThemeButton(button, dark) {
    const label = t(dark ? 'lightTheme' : 'darkTheme');
    button.setAttribute('aria-label', label);
    button.setAttribute('title', label);
    button.setAttribute('aria-pressed', String(dark));
  }

  function syncTheme() {
    const dark = document.documentElement.dataset.theme === 'dark';
    syncThemeButton(themeToggle, dark);
    document.querySelector('meta[name="theme-color"]').content = dark ? '#161618' : '#f4f5f8';
  }

  async function toggleTheme() {
    if (themeChanging) return;
    closeLanguageMenu();
    const root = document.documentElement;
    const theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    const applyTheme = () => {
      root.dataset.theme = theme;
      try { localStorage.setItem('skin-theme', theme); } catch {}
      syncTheme();
    };

    const button = themeToggle.getBoundingClientRect();
    const x = button.left + button.width / 2;
    const y = button.top + button.height / 2;
    const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    const main = document.querySelector('main');
    const mainRect = main.getBoundingClientRect();
    const toolbar = document.querySelector('.page-toolbar');
    const toolbarRect = toolbar.getBoundingClientRect();
    const overlay = document.createElement('div');
    overlay.className = 'theme-reveal';
    overlay.dataset.theme = theme;
    overlay.setAttribute('aria-hidden', 'true');
    overlay.inert = true;
    overlay.style.clipPath = `circle(0px at ${x}px ${y}px)`;
    const snapshot = main.cloneNode(true);
    snapshot.querySelectorAll('[id]').forEach((element) => element.removeAttribute('id'));
    snapshot.style.cssText = `position:absolute;top:${mainRect.top}px;left:${mainRect.left}px;width:${mainRect.width}px;max-width:none;margin:0`;
    snapshot.querySelector('input').value = search.value;
    syncThemeButton(snapshot.querySelector('.theme-toggle'), theme === 'dark');
    const snapshotToolbar = snapshot.querySelector('.page-toolbar');
    const toolbarSpace = document.createElement('div');
    toolbarSpace.style.height = `${toolbarRect.height}px`;
    toolbarSpace.style.marginBottom = getComputedStyle(toolbar).marginBottom;
    snapshotToolbar.replaceWith(toolbarSpace);
    snapshotToolbar.style.position = 'absolute';
    snapshotToolbar.style.top = `${toolbarRect.top - mainRect.top}px`;
    snapshotToolbar.style.left = `${toolbarRect.left - mainRect.left}px`;
    snapshotToolbar.style.width = `${toolbarRect.width}px`;
    snapshotToolbar.style.margin = '0';
    snapshot.append(snapshotToolbar);
    // Keep the transition layer small; cards outside the viewport only need their space.
    const cards = [...main.querySelectorAll('.skin-card')];
    snapshot.querySelectorAll('.skin-card').forEach((card, index) => {
      const rect = cards[index].getBoundingClientRect();
      if (rect.bottom < 0 || rect.top > innerHeight) {
        card.replaceChildren();
        card.style.height = `${rect.height}px`;
      }
    });
    overlay.append(snapshot);
    document.querySelectorAll('.app-install-bar,.quick-bar').forEach((bar) => {
      const barSnapshot = bar.cloneNode(true);
      barSnapshot.querySelectorAll('[id]').forEach((element) => element.removeAttribute('id'));
      overlay.append(barSnapshot);
    });
    themeChanging = true;
    root.classList.add('theme-transitioning');
    document.body.append(overlay);
    try {
      // Let the browser prepare the layer before starting the reveal.
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      await overlay.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
        { duration: 500, easing: 'linear', fill: 'both' }
      ).finished;
    } catch {
      // Still apply the selected theme if an animation is interrupted.
    } finally {
      applyTheme();
      overlay.remove();
      root.classList.remove('theme-transitioning');
      themeChanging = false;
    }
  }

  function openDetail(mod) {
    currentMod = mod;
    renderDetail(mod);
    detailDialog.showModal();
    detailDialog.scrollTop = 0;
  }

  function renderDetail(mod) {
    const image = document.querySelector('#detail-image');
    image.onerror = () => { image.onerror = null; image.src = 'assets/placeholder.svg'; };
    image.src = /^data:image\/(jpeg|png|webp|gif);base64,/i.test(mod.image || '') ? mod.image : safeLink(mod.image) || 'assets/placeholder.svg';
    image.alt = `${titleCase(mod.hero)} — ${titleCase(mod.skin)}`;
    image.style.objectPosition = /^(center|top|bottom|left|right|[\d.%\s]+)$/.test(mod.position || '') ? mod.position : 'center';
    document.querySelector('#detail-hero').textContent = mod.hero;
    document.querySelector('#detail-title').textContent = titleCase(mod.skin);
    document.querySelector('#detail-category').textContent = normalize(mod.category || '') === 'mien phi' ? t('free') : mod.category || 'MOD';
    document.querySelector('#detail-description').textContent = describeMod(mod);
    const download = document.querySelector('#detail-download');
    const url = safeLink(mod.link_android);
    const hasDownload = Boolean(url);
    download.hidden = !hasDownload;
    if (url) download.href = url;
    else download.removeAttribute('href');
    document.querySelector('#detail-android-downloads').hidden = !hasDownload;
    document.querySelector('#detail-unavailable').hidden = hasDownload;
    document.querySelector('.detail-note').hidden = !hasDownload;
  }

  function filterSkins() {
    const words = normalize(search.value.trim()).split(/\s+/).filter(Boolean);
    let visible = 0;
    let skinCount = 0;
    heroes.forEach((hero) => {
      let matching = 0;
      hero.entries.forEach(({card, text}) => {
        const matches = words.every((word) => text.includes(word));
        card.hidden = !matches;
        if (matches) matching++;
      });
      hero.section.hidden = matching === 0;
      hero.count.textContent = words.length && matching !== hero.entries.length
        ? t('matchingCount', { count: matching, total: hero.entries.length })
        : t('skinCount', { count: hero.entries.length });
      if (matching) { visible++; skinCount += matching; }
    });
    count.textContent = t('summary', { heroes: visible, skins: skinCount });
    grid.hidden = visible === 0;
    emptyState.hidden = visible > 0;
    retry.hidden = true;
    emptyMessage.textContent = t(heroes.length ? 'noResults' : 'noSkins');
  }

  function createHeroSection(hero, index) {
    const section = document.createElement('section');
    section.className = 'hero-section';
    section.dataset.heroIndex = index;
    section.setAttribute('aria-labelledby', `hero-title-${index}`);
    const header = document.createElement('header');
    header.className = 'hero-section-heading';
    const image = document.createElement('img');
    image.className = 'hero-portrait';
    image.alt = '';
    image.width = 44;
    image.height = 44;
    image.loading = 'lazy';
    image.decoding = 'async';
    image.onerror = () => { image.onerror = null; image.src = 'assets/placeholder.svg'; };
    image.src = /^\d+$/.test(String(hero.id || ''))
      ? `https://dl.ops.kgtw.garenanow.com/CHT/HeroTrainingLoadingNew_B36/${hero.id}00.jpg`
      : 'assets/placeholder.svg';
    const info = document.createElement('div');
    info.className = 'hero-section-meta';
    const name = document.createElement('h2');
    name.id = `hero-title-${index}`;
    name.className = 'hero-section-name';
    name.textContent = titleCase(hero.name);
    const total = document.createElement('p');
    total.className = 'hero-section-count';
    total.textContent = t('skinCount', { count: hero.entries.length });
    info.append(name, total);
    header.append(image, info);
    const skinGrid = document.createElement('div');
    skinGrid.className = 'skin-grid';
    skinGrid.setAttribute('aria-label', t('skinsOf', { hero: titleCase(hero.name) }));
    hero.entries.forEach((entry, skinIndex) => {
      const card = createCard(entry.mod, skinIndex);
      entry.card = card;
      skinGrid.append(card);
    });
    section.append(header, skinGrid);
    hero.section = section;
    hero.skinGrid = skinGrid;
    hero.count = total;
    return hero;
  }

  function safeLink(value) {
    if (typeof value !== 'string' || !value.trim()) return '';
    try { const url = new URL(value); return ['https:', 'http:'].includes(url.protocol) ? url.href : ''; }
    catch { return ''; }
  }

  function createCard(mod, index) {
    const card = document.createElement('article');
    card.className = 'skin-card';
    card.dataset.modIndex = index;
    const preview = document.createElement('button');
    preview.type = 'button';
    preview.className = 'skin-preview';
    preview.setAttribute('aria-label', t('viewSkin', { hero: titleCase(mod.hero), skin: titleCase(mod.skin) }));
    preview.setAttribute('aria-haspopup', 'dialog');
    preview.setAttribute('aria-controls', 'detail-dialog');
    const image = document.createElement('img');
    image.className = 'skin-image';
    image.alt = `${titleCase(mod.hero)} — ${titleCase(mod.skin)}`;
    image.loading = 'lazy';
    image.decoding = 'async';
    image.onerror = () => { image.onerror = null; image.src = 'assets/placeholder.svg'; };
    image.src = /^data:image\/(jpeg|png|webp|gif);base64,/i.test(mod.image || '') ? mod.image : safeLink(mod.image) || 'assets/placeholder.svg';
    if (/^(center|top|bottom|left|right|[\d.%\s]+)$/.test(mod.position || '')) image.style.objectPosition = mod.position;

    const info = document.createElement('div');
    info.className = 'skin-info';
    const hero = document.createElement('p');
    hero.className = 'hero-name';
    hero.textContent = mod.hero;
    const name = document.createElement('h3');
    name.className = 'skin-name';
    const title = document.createElement('button');
    title.type = 'button';
    title.className = 'skin-title-button';
    title.textContent = titleCase(mod.skin);
    title.setAttribute('aria-haspopup', 'dialog');
    title.setAttribute('aria-controls', 'detail-dialog');
    name.append(title);
    const bottom = document.createElement('div');
    bottom.className = 'skin-bottom';
    const platform = document.createElement('span');
    platform.className = 'platform';
    platform.textContent = platformText(mod);
    bottom.append(platform);

    const details = document.createElement('button');
    details.type = 'button';
    details.className = 'download';
    details.setAttribute('aria-label', t('viewDetails', { hero: titleCase(mod.hero), skin: titleCase(mod.skin) }));
    details.setAttribute('aria-haspopup', 'dialog');
    details.setAttribute('aria-controls', 'detail-dialog');
    details.innerHTML = '<span data-i18n="details"></span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg>';
    details.querySelector('span').textContent = t('details');
    bottom.append(details);
    info.append(hero, name, bottom);
    preview.append(image);
    card.append(preview, info);
    return card;
  }

  async function loadMods() {
    catalogState = 'loading';
    grid.setAttribute('aria-busy', 'true');
    count.textContent = t('loading');
    emptyState.hidden = true;
    search.disabled = true;
    try {
      const response = await fetch('mods.json', { cache: 'no-cache' });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      if (!Array.isArray(data) || data.some((hero) => !hero || typeof hero.hero !== 'string' || !hero.hero.trim()
        || !Array.isArray(hero.skins)
        || hero.skins.some((skin) => !skin || typeof skin.skin !== 'string' || !skin.skin.trim()))) {
        throw new Error('mods.json must contain hero groups with a skins array');
      }
      heroes = data.map((hero) => ({
        name: hero.hero, id: hero.hero_id,
        entries: hero.skins.map((skin) => ({ mod: { ...skin, hero: hero.hero }, text: normalize(`${hero.hero} ${skin.skin}`) }))
      }))
        .sort((a, b) => a.name.localeCompare(b.name, 'vi'))
        .map(createHeroSection);
      grid.replaceChildren(...heroes.map(({section}) => section));
      catalogState = 'ready';
      search.disabled = false;
      filterSkins();
    } catch (error) {
      catalogState = 'error';
      grid.hidden = true;
      count.textContent = t('loadFailed');
      emptyState.hidden = false;
      retry.hidden = false;
      emptyMessage.textContent = t(location.protocol === 'file:' ? 'localFileError' : 'indexLoadError');
      console.error('Unable to load mods.json:', error);
    } finally { grid.setAttribute('aria-busy', 'false'); }
  }
  retry.addEventListener('click', loadMods);
  search.addEventListener('input', filterSkins);
  themeToggle.addEventListener('click', toggleTheme);
  languageToggle.addEventListener('click', () => languageMenu.hidden ? openLanguageMenu() : closeLanguageMenu());
  languageMenu.addEventListener('click', (event) => {
    const option = event.target.closest('[data-language]');
    if (!option || !Object.hasOwn(messages, option.dataset.language)) return;
    language = option.dataset.language;
    try { localStorage.setItem('shop-language', language); } catch {}
    syncLanguage();
    closeLanguageMenu(true);
  });
  languagePicker.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') { closeLanguageMenu(true); event.preventDefault(); return; }
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    if (languageMenu.hidden) { openLanguageMenu(); return; }
    const index = languageOptions.indexOf(document.activeElement);
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? languageOptions.length - 1
      : (index + (event.key === 'ArrowDown' ? 1 : -1) + languageOptions.length) % languageOptions.length;
    languageOptions[next].focus({ preventScroll: true });
  });
  languagePicker.addEventListener('focusout', (event) => {
    if (!languagePicker.contains(event.relatedTarget)) closeLanguageMenu();
  });
  document.addEventListener('click', (event) => {
    if (!languagePicker.contains(event.target)) closeLanguageMenu();
  });
  grid.addEventListener('click', (event) => {
    const card = event.target.closest('[data-mod-index]');
    const section = card?.closest('[data-hero-index]');
    if (section) {
      const mod = heroes[Number(section.dataset.heroIndex)].entries[Number(card.dataset.modIndex)]?.mod;
      if (mod) openDetail(mod);
    }
  });
  document.querySelector('#close-detail').addEventListener('click', () => detailDialog.close());
  detailDialog.addEventListener('click', (event) => {
    if (event.target !== detailDialog) return;
    const rect = detailDialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) detailDialog.close();
  });
  syncLanguage();
  loadMods();
})();
