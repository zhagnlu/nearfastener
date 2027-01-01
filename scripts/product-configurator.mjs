import { dimensionGuide } from './dimension-guide.mjs';

const decimal = 'type="number" min="0.01" step="any"';
function field([name, label, , attrs = '', options = []]) {
  return `<label><span>${label}</span><input name="${name}" maxlength="160" ${attrs} ${options.length ? `list="sc-${name}"` : ''}>
  ${options.length ? `<datalist id="sc-${name}">${options.map(value => `<option>${value}</option>`).join('')}</datalist>` : ''}</label>`;
}

function measurements({shape, inch, family}) {
  const diameter = ['diameter','Diameter','d','dir="ltr"'];
  const pitch = ['thread_pitch','Thread Pitch','P',decimal + ' placeholder="mm"'];
  const length = ['length','Length (mm)','L',decimal];
  if (family === 'nut') {
    const extra = {
      jam: ['flats','Width across flats (mm)','s'], hexWeld: ['panel','Panel thickness (mm)','t'],
      cage: ['panel','Panel thickness (mm)','t'], slottedNut: ['outside','Outside diameter (mm)','D'],
      nylonFlange: ['outside','Outside diameter (mm)','D'], metalFlange: ['outside','Outside diameter (mm)','D'],
      wing: ['span','Wing span (mm)','W'], cap: ['depth','Usable depth (mm)','H'],
      squareNut: ['flats','Width across flats (mm)','s'], metalLock: ['flats','Width across flats (mm)','s'],
      slotNut: ['slot','Slot width (mm)','s'], rivet: ['panel','Panel thickness (mm)','t'],
      weld: ['panel','Panel thickness (mm)','t'],
    }[shape];
    return [diameter,pitch,['height','Nut height (mm)','m',decimal],[...extra,decimal]];
  }
  if (family === 'washer') {
    const core = [['diameter','Nominal size','N','dir="ltr"'],['bore','Inside diameter (mm)','d',decimal]];
    if (shape === 'taper') return [...core,['side','Side length (mm)','s',decimal],['thin','Thin edge (mm)','t₁',decimal],['thick','Thick edge (mm)','t₂',decimal]];
    return [...core,['outside','Outside diameter (mm)','D',decimal],['thickness','Thickness (mm)','t',decimal]];
  }
  if (family === 'assembly') return [diameter,length,pitch,['flat_od','Flat washer OD (mm)','D₁',decimal],['spring_od','Spring washer OD (mm)','D₂',decimal]];
  if (inch) return [diameter,['length','Length (in)','L','dir="ltr"'],['thread_pitch','Threads per inch','TPI','type="number" min="1" step="1"']];
  if (['nut','flangeNut','coupling','lock'].includes(shape)) return [diameter,pitch,['height','Nut height (mm)','m',decimal]];
  if (['washer','split'].includes(shape)) return [
    ['diameter','Bolt size','M','dir="ltr"'],['bore','Inside diameter (mm)','d',decimal],
    ['outside','Outside diameter (mm)','D',decimal],['thickness','Thickness (mm)','t',decimal],
  ];
  if (shape === 'shoulder') return [diameter, pitch,['shoulder_d','Shoulder diameter (mm)','D',decimal],['shoulder_l','Shoulder length (mm)','L',decimal]];
  if (shape === 'wingScrew') return [diameter,length,pitch,['span','Wing span (mm)','W',decimal]];
  if (['tap','drill','drillSunk','panDrill'].includes(shape)) return [diameter,length];
  return [diameter,length,pitch];
}

function shortcuts({diameters = {}, inch, thread}, escape) {
  const sizes = [...new Set(Object.values(diameters).flat())];
  if (!sizes.length) return '';
  if (!inch) sizes.sort((a,b) => a.localeCompare(b, 'en', {numeric:true}));
  const buttons = sizes.map(size => {
    const types = Object.keys(diameters).filter(type => diameters[type].includes(size));
    return `<button type="button" dir="ltr" data-size="${escape(size)}" data-threads="${types.join(' ')}" aria-pressed="false">${escape(size)}</button>`;
  });
  return `<div class="sc-sizes${inch ? ' sc-inch' : ''}" hidden>
  <p>${thread === 'select' ? 'Suggested diameters vary by thread type. Enter other sizes manually. Availability is subject to review.' : 'Reference sizes only. Enter other sizes manually. Availability is subject to review.'}</p>
  ${buttons.join('')}</div>`;
}

function threadControls(mode) {
  if (!mode) return '';
  const choices = [['','To be confirmed'],['full','Full thread'],['partial','Partial thread']];
  const picker = mode === 'select' ? `<div class="sc-switch">${choices.map(([value,label]) =>
    `<label><input type="radio" name="thread_type" value="${value}"${!value ? ' checked' : ''}><span>${label}</span></label>`
  ).join('')}</div>` : `<input type="hidden" name="thread_type" value="${mode}"><strong>${mode === 'full' ? 'Full thread' : 'Partial thread'}</strong>`;
  return `<fieldset class="sc-thread" hidden><legend>Thread</legend>${picker}
    <label class="sc-thread-length" hidden><span>Threaded length (mm)</span><input ${decimal} name="thread_length" disabled></label>
  </fieldset>`;
}

export function productConfigurator(product, crumbs, specs, escape) {
  const {selection, detail} = product;
  if (!selection || !['select','full','partial',undefined].includes(selection.thread)) {
    throw new Error('Missing or invalid selection profile: ' + product.id);
  }
  for (const [group, values] of Object.entries(selection.diameters ?? {})) {
    if (!['any','partial','full'].includes(group) || !Array.isArray(values) ||
        !values.every(size => typeof size === 'string' && size.trim()) || new Set(values).size !== values.length) {
      throw new Error('Invalid diameter suggestions: ' + product.id);
    }
  }
  const dims = measurements(selection);
  const title = escape(product.title);
  const intro = selection.shape === 'socket' ? 'Measure length from under the head. Check head clearance and access for the hex key.' : escape(product.description);
  const washer = selection.family === 'washer' || ['washer','split'].includes(selection.shape);
  const custom = product.standard === 'Drawing / specification';
  const fields = [
    ['material','Material',null,'',custom ? ['Carbon Steel','Alloy Steel','Stainless steel'] : []],
    ['property_class',washer ? 'Hardness' : 'Property Class'],
    ['surface_treatment','Surface Treatment',null,'',custom ? ['Black Oxide','Zinc Plated','Zinc Flake'] : []],
    ['quantity','Quantity',null,'type="number" min="1" step="1"'],
  ];
  return `<div class="sc-heading">${crumbs}
      <h1>${title}</h1>
      <p class="sc-intro">${intro}</p>
    </div>
    <div class="sc-grid">
      <div class="sc-media"><img src="${escape(product.image)}" width="1200" height="800" alt="${title}">
        ${dimensionGuide(selection.shape, selection.thread === 'partial', dims)}
      </div>
      <div class="sc-config">
        ${specs}
        <form action="/rfq" method="get" data-product-request data-product-config>
          <input type="hidden" name="product_id" value="${escape(product.id)}"><input type="hidden" name="lang" value="en" data-request-language><input type="hidden" name="length_unit" value="${selection.inch ? 'in' : 'mm'}">
          <h2>Request a Quote</h2>
          <div class="sc-fields${dims.length === 3 || dims.length === 5 ? '' : ' sc-pairs'}">${dims.slice(0,dims.length === 5 ? 3 : dims.length).map(field).join('')}</div>${dims.length === 5 ? `<div class="sc-fields sc-pairs">${dims.slice(3).map(field).join('')}</div>` : ''}
          ${shortcuts(selection,escape)}
          ${threadControls(selection.thread)}${selection.requestLabel ? `<label class="sc-request"><span>${escape(selection.requestLabel)}</span><input name="variant" maxlength="160" dir="auto"></label>` : ''}
          <div class="sc-fields sc-pairs">${fields.map(field).join('')}</div>
          <output dir="auto" aria-live="polite"></output>
          <button class="product-button" type="submit">Continue to RFQ</button>
          <p class="sc-help">${escape(detail?.availability ?? 'Sizes in the standard are reference information. Availability and lead time are confirmed with your quotation.')}</p>
        </form>
      </div>
    </div>`.replace(/^[ \t]+$/gm, '');
}
