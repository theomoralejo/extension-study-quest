/**
 * placeholders.js — campos do registro dentro das respostas rapidas.
 *
 * No texto da resposta, `#Nome_API` (ex.: #Deal_Name, #Stage, #Owner) vira o
 * valor daquele campo no registro aberto, na hora de inserir. Token que nao e
 * campo do modulo fica como esta: hashtag comum no texto nao some. Fora de
 * pagina de registro, nada e trocado.
 *
 * Registro: GET /{modulo}/{id} (v8; `fields` so e obrigatorio na listagem).
 * No Client Portal (*.zcrmportals.*), se o Zoho bloquear `/settings/fields`
 * ou o GET do registro, cai para as chaves do proprio registro ou para os
 * campos visiveis no DOM (`data-zcqa="value_..."` / `cx-prop-value`).
 *
 * Expoe `globalThis.SQPlaceholders = { fields, fill, fillAll, format, TOKEN }`.
 */
(function () {
    'use strict';

    var TOKEN = /#([A-Za-z][A-Za-z0-9_]*)/g;
    var TTL = 15000; // titulo e texto do mesmo template: uma leitura so
    var SKIP_TYPES = { subform: 1, fileupload: 1, imageupload: 1, profileimage: 1 };
    var recordCache = { key: null, at: 0, promise: null };
    var metaCache = {};

    // Rotulos padrao da Study Quest -> Nome API no Zoho (usado no fallback DOM do portal).
    var LABEL_TO_API = {
        'deal name': 'Deal_Name',
        'deal owner': 'Owner',
        'lead owner': 'Owner',
        'contact owner': 'Owner',
        'submitted by': 'Submitted_by',
        'days on stage': 'Formula_19',
        'sales person': 'Sales_person1',
        'student rep': 'Sales_person1',
        'student consultant': 'Student_Consultant',
        'assessment tracker': 'Contact_Pipeline',
        'days on this stage': 'Days_on_This_stage',
        'all conditions met': 'All_Conditions_Met',
        'no. of apps': 'Number_of_applications',
        'important observations': 'Important_Notes1',
        'email address': 'Email',
        'contact email': 'Email',
        'closing date': 'Closing_Date',
        'date of birth': 'Date_of_Birth',
        'degree level': 'Degree_Level',
        'application route': 'Application_Route',
        'city of studies': 'City_of_Studies',
        'app id': 'APP_ID',
        'student id': 'Student_ID',
        'visa type': 'Visa_Type',
        'passport number': 'Passport_Number',
        'share code': 'Share_Code',
        'lead source': 'Lead_Source',
        'preparation pipeline': 'Preparation_Pipeline',
        'preparation booking contact': 'Preparation_Booking_Contact'
    };

    function api() { return globalThis.SQZoho; }
    function isPortal() { return !!(api() && api().isPortal && api().isPortal()); }

    function labelToApiName(label) {
        var norm = (label || '').replace(/\s+/g, ' ').trim().toLowerCase();
        if (LABEL_TO_API[norm]) return LABEL_TO_API[norm];
        var derived = (label || '').trim().replace(/[^A-Za-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
        return /^[A-Za-z][A-Za-z0-9_]*$/.test(derived) ? derived : null;
    }

    function readDomFieldValue(el) {
        if (!el) return '';
        if (el.hasAttribute && el.hasAttribute('cx-prop-value')) {
            return (el.getAttribute('cx-prop-value') || '').trim();
        }
        var crux = el.querySelector && el.querySelector('[cx-prop-value]');
        if (crux) {
            var attr = crux.getAttribute('cx-prop-value');
            if (attr !== null) return attr.trim();
        }
        if ((el.classList && el.classList.contains('dv_noDataSign')) ||
            (el.querySelector && el.querySelector('.dv_noDataSign'))) {
            return '';
        }
        var clone = el.cloneNode(true);
        if (clone.querySelectorAll) {
            clone.querySelectorAll('dummy-port-element, button, .zoho-copy-btn, .zoho-wa-btn, .zfh-icon, script, style')
                .forEach(function (n) { n.remove(); });
        }
        var txt = (clone.textContent || '').replace(/\s+/g, ' ').trim();
        txt = txt.replace(/\s*(?:Show More\s*Show Less|Show More|Show Less)\s*$/i, '').trim();
        if (txt === '-' || txt === '—' || txt === '-None-') return '';
        return txt;
    }

    /** Le os campos visiveis da tela de detalhes no Client Portal (reserva quando o GET falha). */
    function scrapeDomRecord() {
        if (typeof document === 'undefined' || !document.querySelectorAll) return null;
        var nodes = document.querySelectorAll('[data-zcqa^="value_"]');
        if (!nodes || !nodes.length) return null;
        var data = {};
        var byApi = {};
        for (var i = 0; i < nodes.length; i++) {
            var el = nodes[i];
            var rawLabel = (el.getAttribute('data-zcqa') || '').slice('value_'.length).trim();
            if (!rawLabel) continue;
            var apiName = labelToApiName(rawLabel);
            if (!apiName) continue;
            var val = readDomFieldValue(el);
            if (!Object.prototype.hasOwnProperty.call(data, apiName) || (!data[apiName] && val)) {
                data[apiName] = val;
                byApi[apiName] = { api: apiName, label: rawLabel, value: val };
            }
        }
        var domFields = Object.keys(byApi).map(function (k) { return byApi[k]; });
        if (!domFields.length) return null;
        domFields.sort(function (a, b) { return a.label.localeCompare(b.label); });
        return { data: data, domFields: domFields };
    }

    function domLabelsByApi() {
        var map = {};
        var dom = scrapeDomRecord();
        if (!dom) return map;
        dom.domFields.forEach(function (f) { map[f.api] = f.label; });
        return map;
    }

    async function currentRecord() {
        var rec = api().recordFromUrl();
        if (!rec) return null;
        var mod = await api().module(rec.tab);
        var key = mod.api + '/' + rec.id;
        if (recordCache.key !== key || Date.now() - recordCache.at > TTL) {
            recordCache = {
                key: key, at: Date.now(),
                promise: api().get('/' + mod.api + '/' + rec.id)
                    .then(function (b) { return { data: (b.data && b.data[0]) || {}, domFields: null }; })
                    .catch(function (err) {
                        if (isPortal()) {
                            var dom = scrapeDomRecord();
                            if (dom) return dom;
                        }
                        throw err;
                    })
            };
            recordCache.promise.catch(function () { recordCache.key = null; });
        }
        var loaded = await recordCache.promise;
        return { module: mod, data: loaded.data, domFields: loaded.domFields };
    }

    function pad(n) { return (n < 10 ? '0' : '') + n; }

    /** Valor do Zoho em texto legivel: lookup pelo nome, lista por virgula, data no formato local. */
    function format(v) {
        if (v === null || v === undefined) return '';
        if (Array.isArray(v)) return v.map(format).filter(Boolean).join(', ');
        if (typeof v === 'boolean') return v ? 'Sim' : 'Não';
        if (typeof v === 'object') return v.name || v.display_value || v.full_name || v.email || '';
        var s = String(v);
        var d = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
        if (d) return d[3] + '/' + d[2] + '/' + d[1];
        if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(s)) {
            var t = new Date(s);
            if (!isNaN(t)) return pad(t.getDate()) + '/' + pad(t.getMonth() + 1) + '/' + t.getFullYear() + ' ' + pad(t.getHours()) + ':' + pad(t.getMinutes());
        }
        return s;
    }

    function meta(mod) {
        if (!metaCache[mod]) {
            metaCache[mod] = api().get('/settings/fields?module=' + encodeURIComponent(mod));
            metaCache[mod].catch(function () { delete metaCache[mod]; });
        }
        return metaCache[mod];
    }

    function hasToken(text) { TOKEN.lastIndex = 0; return TOKEN.test(text || ''); }

    function isSkippableValue(v) {
        if (v === null || v === undefined) return false;
        if (Array.isArray(v)) {
            return v.length > 0 && typeof v[0] === 'object' && v[0] !== null &&
                !(v[0].name || v[0].display_value || v[0].full_name || v[0].email);
        }
        if (typeof v === 'object') {
            return !(v.name || v.display_value || v.full_name || v.email);
        }
        return false;
    }

    /**
     * Troca os #campos de cada texto pelos valores do registro aberto.
     * Resolve { texts, status, error }: status 'ok' | 'sem-campos' | 'sem-registro' | 'erro'.
     * Em falha os textos voltam intactos e o motivo vai em `error`, para a tela avisar.
     */
    async function fillAll(texts) {
        texts = (texts || []).map(function (t) { return t || ''; });
        if (!texts.some(hasToken)) return { texts: texts, status: 'sem-campos' };
        var rec;
        try { rec = await currentRecord(); } catch (e) { return { texts: texts, status: 'erro', error: e.message }; }
        if (!rec) return { texts: texts, status: 'sem-registro' };
        // Campo do modulo vazio no registro vira texto vazio; o Zoho pode omiti-lo da resposta.
        var known = {};
        try {
            ((await meta(rec.module.api)).fields || []).forEach(function (f) { known[f.api_name] = 1; });
        } catch (e) {
            if (rec.domFields) rec.domFields.forEach(function (f) { known[f.api] = 1; });
        }
        return {
            status: 'ok',
            texts: texts.map(function (text) {
                return text.replace(TOKEN, function (all, name) {
                    if (Object.prototype.hasOwnProperty.call(rec.data, name)) return format(rec.data[name]);
                    return known[name] ? '' : all;
                });
            })
        };
    }

    async function fill(text) { return (await fillAll([text])).texts[0]; }

    /** Campos do modulo aberto, com o valor deste registro, para o seletor do popup. */
    async function fields() {
        var rec = await currentRecord();
        if (!rec) return null;
        try {
            var m = await meta(rec.module.api);
            var list = (m.fields || []).filter(function (f) {
                return f.api_name && !SKIP_TYPES[f.data_type] && /^[A-Za-z][A-Za-z0-9_]*$/.test(f.api_name);
            }).map(function (f) {
                return { api: f.api_name, label: f.field_label || f.display_label || f.api_name, value: format(rec.data[f.api_name]) };
            });
            list.sort(function (a, b) { return a.label.localeCompare(b.label); });
            return { module: rec.module.label, fields: list };
        } catch (e) {
            // No Client Portal, `/settings/fields` costuma retornar 403: monta a lista
            // a partir das chaves do proprio registro (ou dos campos lidos do DOM).
            if (!isPortal()) throw e;
            if (rec.domFields) return { module: rec.module.label, fields: rec.domFields.slice() };
            var labels = domLabelsByApi();
            var fallback = Object.keys(rec.data).filter(function (k) {
                return k !== 'id' && /^[A-Za-z][A-Za-z0-9_]*$/.test(k) && !isSkippableValue(rec.data[k]);
            }).map(function (k) {
                return { api: k, label: labels[k] || k.replace(/_/g, ' '), value: format(rec.data[k]) };
            });
            if (!fallback.length) throw e;
            fallback.sort(function (a, b) { return a.label.localeCompare(b.label); });
            return { module: rec.module.label, fields: fallback };
        }
    }

    globalThis.SQPlaceholders = { fields: fields, fill: fill, fillAll: fillAll, format: format, TOKEN: TOKEN };
})();
