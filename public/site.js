function contactEmailDraft(values, t = (text) => text) {
  const subject = String(values.subject || 'Near Fastener enquiry').slice(0, 300);
  const name = String(values.name || '').slice(0, 300);
  const email = String(values.email || '').slice(0, 300);
  const message = String(values.message || '').slice(0, 5000);
  const body = `${t('Name')}: ${name}\n${t('Email')}: ${email}\n\n${message}`;
  return `mailto:info@nearfastener.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

// Shared, dependency-free behavior for the app and the standalone HTML export.
function initNearFastener() {
  const messages = new Map([...document.querySelectorAll('#site-messages [data-source]')].map(node => [node.dataset.source, node.textContent]));
  const t = (text) => messages.get(text) || text;
  const header = document.querySelector('header');
  const main = document.querySelector('main');
  const toggle = header?.querySelector('button');
  if (location.protocol === 'file:') {
    document.querySelectorAll('[data-offline-href], [data-offline-action]').forEach((node) => {
      for (const attr of ['href', 'action']) {
        const value = node.getAttribute(`data-offline-${attr}`);
        if (value) node.setAttribute(attr, value);
      }
    });
  }
  const desktopNav = header?.querySelector('nav');
  const route = document.querySelector('[data-page-path]')?.getAttribute('data-page-path') || location.pathname;

  const setCurrentNav = (nav) => {
    nav?.querySelectorAll('a').forEach((link) => {
      const target = link.dataset.route || new URL(link.href, location.href).pathname;
      const selected = route === target || route.startsWith(target + '/') || (target === '/products' && route.startsWith('/product/'));
      if (selected) {
        link.setAttribute('aria-current', 'page');
        link.classList.add('is-current');
      }
    });
  };
  setCurrentNav(desktopNav);

  const articleFilters = document.querySelector('[data-resource-filters]');
  if (articleFilters) {
    const buttons = [...articleFilters.querySelectorAll('[data-resource-filter]')];
    const articles = document.querySelectorAll('[data-resource-card]');
    const selectTopic = (topic) => {
      if (!buttons.some((button) => button.dataset.resourceFilter === topic)) topic = 'all';
      buttons.forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.resourceFilter === topic)));
      articles.forEach((article) => { article.hidden = topic !== 'all' && article.dataset.topic !== topic; });
    };
    selectTopic(new URLSearchParams(location.search).get('topic') || 'all');
    buttons.forEach((button) => button.addEventListener('click', () => selectTopic(button.dataset.resourceFilter)));
    articleFilters.hidden = false;
  }

  if (header && toggle && desktopNav) {
    const mobileNav = desktopNav.cloneNode(true);
    mobileNav.id = 'mobile-navigation';
    mobileNav.className = 'mobile-navigation';
    mobileNav.setAttribute('aria-label', t('Mobile navigation'));
    mobileNav.hidden = true;
    const quote = header.querySelector('a[href$="/rfq"], a[data-route="/rfq"]')?.cloneNode(true);
    if (quote) { quote.className = 'mobile-quote'; mobileNav.append(quote); }
    header.append(mobileNav);
    toggle.setAttribute('aria-controls', mobileNav.id);
    toggle.setAttribute('aria-expanded', 'false');
    const close = () => {
      mobileNav.hidden = true;
      toggle.setAttribute('aria-expanded', 'false');
      toggle.setAttribute('aria-label', t('Toggle menu'));
    };
    toggle.addEventListener('click', () => {
      const open = mobileNav.hidden;
      mobileNav.hidden = !open;
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', t(open ? 'Close menu' : 'Toggle menu'));
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && !mobileNav.hidden) { close(); toggle.focus(); }
    });
    document.addEventListener('click', (event) => {
      if (!mobileNav.hidden && !header.contains(event.target)) close();
    });
    mobileNav.addEventListener('click', (event) => { if (event.target.closest('a')) close(); });
    window.matchMedia('(min-width: 1280px)').addEventListener('change', (event) => { if (event.matches) close(); });
    const onScroll = () => header.classList.toggle('header-scrolled', window.scrollY > 20);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  // Content remains fully visible if JavaScript is disabled or motion is reduced.
  if ('IntersectionObserver' in window && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.remove('reveal-pending');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.05, rootMargin: '0px 0px -20px 0px' });
    main?.querySelectorAll('[data-reveal]').forEach((element) => {
      if (element.getBoundingClientRect().top > window.innerHeight) {
        element.classList.add('reveal-pending');
        observer.observe(element);
      }
    });
  }

  const threadDescription = (type, length) => {
    if (type === 'full') return t('Full thread');
    if (type !== 'partial') return '';
    return t('Partial thread') + (length && /^\d+(?:\.\d+)?$/.test(length) ? ' · ' + t('Threaded length (mm)') + ' ' + length : '');
  };
  const extraDimensions = {
    span: t('Wing span (mm)'), depth: t('Usable depth (mm)'), flats: t('Width across flats (mm)'),
    slot: t('Slot width (mm)'), panel: t('Panel thickness (mm)'), side: t('Side length (mm)'),
    thin: t('Thin edge (mm)'), thick: t('Thick edge (mm)'),
    flat_od: t('Flat washer OD (mm)'), spring_od: t('Spring washer OD (mm)'),
    height: t('Nut height (mm)'), bore: t('Inside diameter (mm)'), outside: t('Outside diameter (mm)'),
    thickness: t('Thickness (mm)'), shoulder_d: t('Shoulder diameter (mm)'), shoulder_l: t('Shoulder length (mm)'),
  };
  const variantNote = (label, value) => label && value?.trim() && value.length <= 160 ? label + ' · ' + value.trim() : '';
  const dimensionNotes = get => Object.entries(extraDimensions).flatMap(([name,label]) => {
    const value = get(name);
    return value && value.length <= 32 && Number(value) > 0 && Number.isFinite(Number(value)) ? [label + ' ' + value] : [];
  });
  document.querySelectorAll('[data-product-config]').forEach(form => {
    // Keep floating contact links clear of product details and quote controls.
    if ('IntersectionObserver' in window) {
      const visibility = new IntersectionObserver(([entry]) => {
        form.classList.toggle('sc-in-view', entry.isIntersecting);
      });
      visibility.observe(form.closest('.sc-grid'));
    }
    const sizes = form.querySelector('.sc-sizes');
    const buttons = form.querySelectorAll('[data-size]');
    const field = name => form.elements.namedItem(name)?.value.trim() || '';
    const update = () => {
      const type = field('thread_type');
      // Keep custom input intact when the buyer changes thread type.
      buttons.forEach(button => {
        button.hidden = Boolean(type) && !button.dataset.threads.split(' ').includes(type);
        button.setAttribute('aria-pressed', String(button.dataset.size === field('diameter').toUpperCase()));
      });
      if (sizes) sizes.hidden = !Array.from(buttons).some(button => !button.hidden);
      const partial = type === 'partial';
      const threaded = form.elements.namedItem('thread_length');
      if (threaded) threaded.disabled = !partial;
      if (threaded) threaded.parentElement.hidden = !partial;
      const length = Number(field('length'));
      const threadLength = Number(field('thread_length'));
      const invalid = partial && length > 0 && threadLength >= length;
      threaded?.setCustomValidity(invalid ? t('Threaded length must be shorter than the screw length.') : '');
      const drawing = form.closest('.sc-grid').querySelector('.sc-drawing');
      drawing.querySelectorAll('[data-reading]').forEach(node => {
        node.textContent = field(node.dataset.reading);
      });
      const outside = form.elements.namedItem('outside');
      outside?.setCustomValidity(field('outside') && Number(field('outside')) <= Number(field('bore'))
        ? t('Outside diameter must exceed inside diameter.') : '');
      form.elements.namedItem('thick')?.setCustomValidity(field('thick') && Number(field('thick')) <= Number(field('thin'))
        ? t('The thick edge must be thicker than the thin edge.') : '');
      form.elements.namedItem('side')?.setCustomValidity(field('side') && Number(field('side')) <= Number(field('bore'))
        ? t('Side length must exceed inside diameter.') : '');
      const hatch = drawing.querySelector('[data-hatch]');
      if (hatch && threaded) {
        const left = Number(hatch.dataset.left), right = Number(hatch.dataset.right);
        const ratio = partial ? (!invalid && length && threadLength ? threadLength / length : 0.6) : 1;
        const start = Math.min(right - 10, Math.round(right - (right - left) * ratio));
        const lines = [];
        for (let x = right-2; x >= start+6; x -= 9) lines.push(`M${x} 51l-6 48`);
        hatch.querySelector('path').setAttribute('d', `M${start} 56H${right}M${start} 94H${right}M${start} 51V99${lines.join('')}`);
      }
      const dimensions = [field('diameter'), field('length') && field('length') + ' ' + field('length_unit')].filter(Boolean).join(' × ');
      const pitch = field('thread_pitch');
      form.querySelector('output').textContent = [
        dimensions, pitch && (field('length_unit') === 'in' ? pitch + ' TPI' : 'P ' + pitch + ' mm'),
        variantNote(form.querySelector('.sc-request span')?.textContent, field('variant')), ...dimensionNotes(field), threadDescription(type, field('thread_length')), field('material'),
        field('property_class'), field('surface_treatment'), field('quantity') && t('Quantity') + ' ' + field('quantity'),
      ].filter(Boolean).join('  /  ');
    };
    buttons.forEach(button => button.addEventListener('click', () => {
      form.elements.namedItem('diameter').value = button.dataset.size;
      update();
    }));
    const threads = form.querySelector('.sc-thread');
    if (threads) threads.hidden = false;
    form.addEventListener('input', update);
    update();
  });

  document.querySelectorAll('[data-preview-form]').forEach((form) => {
    if (form.dataset.previewForm === 'rfq') {
      const params = new URLSearchParams(location.search);
      const product = [...form.querySelectorAll('[data-rfq-product-id]')].find((item) => item.dataset.rfqProductId === params.get('product_id'));
      if (product) {
        form.querySelector('[data-rfq-context]').hidden = false;
        product.hidden = false;
        if (product.dataset.rfqProductId.includes('washer')) {
          form.querySelector('label[for="field-property_class"]').textContent = t('Hardness');
          form.elements.namedItem('property_class').removeAttribute('placeholder');
          form.querySelector('label[for="field-diameter"]').textContent = product.dataset.nominalSize ? t('Nominal size') : t('Bolt size');
          if (product.dataset.nominalSize) form.elements.namedItem('diameter').removeAttribute('placeholder');
        }
        const notes = [variantNote(product.dataset.variantLabel, params.get('variant')), threadDescription(params.get('thread_type'), params.get('thread_length')), ...dimensionNotes(name => params.get(name))].filter(Boolean);
        const message = form.elements.namedItem('message');
        if (notes.length && !message.value) message.value = notes.join('\n');
        const productField = form.elements.namedItem('product');
        const automaticTitle = product.dataset.productTitle;
        productField.value = automaticTitle;
        form.elements.namedItem('standard').value = product.dataset.productStandard;
        for (const name of ['diameter', 'length', 'thread_pitch', 'material', 'property_class', 'surface_treatment', 'quantity']) {
          const value = params.get(name);
          if (value && value.length <= 160) {
            if (params.get('length_unit') === 'in' && ['length','thread_pitch'].includes(name)) {
              form.elements.namedItem(name).value = value + (name === 'length' ? ' in' : ' TPI');
              continue;
            }
            form.elements.namedItem(name).value = name === 'length' && params.get('length_unit') === 'mm' && /^\d+(?:\.\d+)?$/.test(value) ? `${value} mm` : value;
          }
        }
      }
    }
    const feedback = form.querySelector('.form-feedback');
    const fileInput = form.querySelector('input[type="file"]');
    const dropzone = fileInput?.parentElement;
    let drawing = null;
    const showFeedback = (message, error = false) => {
      feedback.hidden = false;
      feedback.classList.toggle('form-error', error);
      feedback.replaceChildren(document.createTextNode(t(message)));
    };
    const checkFile = (file) => {
      if (!file) { drawing = null; return; }
      const extension = file.name.split('.').pop()?.toLowerCase();
      const allowed = ['pdf', 'dwg', 'dxf', 'xls', 'xlsx', 'doc', 'docx', 'jpg', 'jpeg', 'png'];
      if (!allowed.includes(extension)) {
        drawing = null;
        fileInput.value = '';
        fileInput.dataset.validationMessage = 'Choose a PDF, CAD, Office document, or JPG/PNG image.';
        fileInput.setCustomValidity(t(fileInput.dataset.validationMessage));
        showFeedback('Please choose a PDF, CAD, Office document, or JPG/PNG image.', true);
        return;
      }
      if (file.size > 10 * 1024 * 1024) {
        drawing = null;
        fileInput.value = '';
        fileInput.dataset.validationMessage = 'The file must be no larger than 10 MB.';
        fileInput.setCustomValidity(t(fileInput.dataset.validationMessage));
        showFeedback('The selected file exceeds the 10 MB limit.', true);
        return;
      }
      fileInput.dataset.validationMessage = '';
      fileInput.setCustomValidity('');
      drawing = file;
      const caption = dropzone.querySelector('p');
      if (caption) caption.dataset.noTranslate = '';
      if (caption) caption.textContent = `${file.name} · ${(file.size / 1024 / 1024).toFixed(2)} MB`;
      feedback.hidden = true;
    };
    if (fileInput && dropzone) {
      fileInput.accept = '.pdf,.dwg,.dxf,.xls,.xlsx,.doc,.docx,.jpg,.jpeg,.png';
      fileInput.addEventListener('change', () => checkFile(fileInput.files?.[0]));
      for (const eventName of ['dragenter', 'dragover']) {
        dropzone.addEventListener(eventName, (event) => { event.preventDefault(); dropzone.classList.add('is-dragging'); });
      }
      for (const eventName of ['dragleave', 'drop']) {
        dropzone.addEventListener(eventName, (event) => { event.preventDefault(); dropzone.classList.remove('is-dragging'); });
      }
      dropzone.addEventListener('drop', (event) => checkFile(event.dataTransfer?.files?.[0]));
    }
    let submitting = false;
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (!form.reportValidity()) return;
      if (form.hasAttribute('data-rfq-submit')) {
        if (submitting) return;
        const button = form.querySelector('button[type="submit"]');
        if (location.protocol === 'file:') { showFeedback('Online submission is unavailable here. Please email info@nearfastener.com with your requirements and drawing.', true); return; }
        const data = new FormData(form);
        const details = [...data.entries()]
          .filter(([key, value]) => typeof value === 'string' && value.trim() && !['website', '_honey', 'message'].includes(key))
          .map(([key, value]) => `${key}: ${value}`);
        const productId = new URLSearchParams(location.search).get('product_id');
        if (productId) details.push(`product_id: ${productId}`);
        details.push(`language: ${document.documentElement.lang || 'en'}`);
        const setHidden = (name, value) => {
          let input = form.querySelector(`input[name="${name}"]`);
          if (!input) { input = document.createElement('input'); input.type = 'hidden'; input.name = name; form.append(input); }
          input.value = value;
        };
        setHidden('_subject', 'Near Fastener RFQ');
        setHidden('_template', 'table');
        setHidden('_replyto', String(data.get('email') || ''));
        setHidden('_honey', String(data.get('_honey') || ''));
        const message = form.querySelector('[name="message"]');
        message.value = [message.value, '', ...details].join('\n');
        // Native multipart submission supports drawings and the provider's CAPTCHA.
        // Do not claim delivery before the provider has confirmed submission.
        if (drawing) {
          const files = new DataTransfer();
          files.items.add(drawing);
          fileInput.files = files.files;
        }
        form.action = 'https://formsubmit.co/info@nearfastener.com';
        form.method = 'post';
        form.enctype = 'multipart/form-data';
        submitting = true;
        button.disabled = true;
        showFeedback('Submitting your request...');
        window.NearFastenerAnalytics?.track('rfq_submit');
        HTMLFormElement.prototype.submit.call(form);
        return;
      }
      if (form.dataset.previewForm === 'contact') {
        const data = new FormData(form);
        const draft = document.createElement('a');
        draft.href = contactEmailDraft(Object.fromEntries(data), t);
        draft.textContent = t('Open Email Draft');
        draft.className = 'download-request';
        showFeedback('Your email draft is ready. Send it from your email app.');
        feedback.append(document.createElement('br'), draft);
        draft.click();
        return;
      }
      const entries = [...new FormData(form).entries()].filter(([, value]) => typeof value === 'string' && value.trim());
      const body = entries.map(([key, value]) => `${t(form.elements.namedItem(key)?.labels?.[0]?.textContent || key.replaceAll('_', ' '))}: ${value}`).join('\n\n');
      const text = `NEAR FASTENER — ${t(form.dataset.previewForm === 'rfq' ? 'Request a Quote' : 'Contact Us')}\n\n${body}${drawing ? `\n\n${t('Selected drawing')}: ${drawing.name}` : ''}\n\n${t('This request has not been sent. A selected drawing is not included in this text file.')}\n`;
      showFeedback('Your request is ready to download. No message or file has been sent.');
      const download = document.createElement('button');
      download.type = 'button';
      download.className = 'download-request';
      download.textContent = t('Download request');
      download.addEventListener('click', () => {
        const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = form.dataset.previewForm === 'rfq' ? 'near-fastener-rfq.txt' : 'near-fastener-message.txt';
        document.body.append(anchor);
        anchor.click();
        anchor.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      });
      feedback.append(document.createElement('br'), download);
      feedback.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
  });
  document.querySelectorAll('[data-request-language]').forEach(input => { input.value = document.documentElement.lang; });
  document.querySelectorAll('[data-language]').forEach(link => {
    const url = new URL(link.href, location.href);
    const query = new URLSearchParams(location.search);
    query.delete('lang');
    url.search = query.toString();
    url.hash = location.hash;
    link.href = url.href;
  });
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initNearFastener, { once: true });
else initNearFastener();
