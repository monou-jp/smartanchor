/*! smartanchor.js - fixed/sticky header friendly anchor correction (BSD-3-Clause) */
/*!
 * SmartAnchor.js v1.1.0
 * Copyright (c) 2026 門王 (https://monou.jp)
 * SPDX-License-Identifier: BSD-3-Clause
 *
 * Redistribution and use in source and binary forms, with or without
 * modification, are permitted provided that the following conditions are met:
 *
 * 1. Redistributions of source code must retain the above copyright notice,
 *    this list of conditions and the following disclaimer.
 * 2. Redistributions in binary form must reproduce the above copyright notice,
 *    this list of conditions and the following disclaimer in the documentation
 *    and/or other materials provided with the distribution.
 * 3. Neither the name of the copyright holder nor the names of its
 *    contributors may be used to endorse or promote products derived from
 *    this software without specific prior written permission.
 *
 * THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS"
 * AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE
 * IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE
 * ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE
 * LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR
 * CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF
 * SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS
 * INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN
 * CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE)
 * ARISING IN ANY WAY OUT OF THE USE OF THIS SOFTWARE, EVEN IF ADVISED OF THE
 * POSSIBILITY OF SUCH DAMAGE.
 */

(function (window, document) {
    'use strict';

    // Non-browser environments (SSR / Node): export a no-op and bail out.
    if (!window || !document) {
        if (typeof module === 'object' && module && module.exports) {
            module.exports = function () { return null; };
        }
        return;
    }

    var VERSION = '1.1.0';

    // Captured synchronously: only available while this file is executing.
    var currentScript = document.currentScript || null;

    // =========================
    // Defaults (edit here for 1-file operation)
    // =========================
    var DEFAULT_CONFIG = {
        // Basic
        selector: 'a[href*="#"], area[href*="#"]', // only same-document links are handled
        exclude: '[data-bs-toggle], [data-toggle], [role="tab"]', // UI widgets that use href="#id"
        offset: 0,                 // number, or function (target) => number
        animate: true,
        duration: 280,
        easing: 'easeOut',         // linear | easeOut | easeInOut | function (t) => t
        respectReducedMotion: true,

        // Recommended (production-friendly)
        updateHash: true,
        historyMode: 'push',       // push | replace
        focus: true,               // focus target for a11y (adds tabindex=-1 until blur)
        ignoreAttr: 'data-smartanchor-ignore', // per-link escape hatch

        // Optional "smart" offset
        // - Keep OFF by default. Turn ON when you can reliably select your header.
        autoOffset: false,
        headerSelector: 'header',

        // Optional: ignore if inside these containers (e.g., modals/sidebars with inner scroll)
        ignoreWithin: '',          // e.g. '.modal, .drawer'

        // Correct native jumps caused by URL bar edits / location.hash changes
        handleHashChange: true,

        // Auto init
        autoInit: false,

        // Hooks
        onBeforeScroll: null,      // return false to cancel (native jump happens instead)
        onAfterScroll: null
    };

    // =========================
    // Helpers (ES5-safe)
    // =========================
    var hasOwn = Object.prototype.hasOwnProperty;

    function isPlainObject(o) {
        return !!o && Object.prototype.toString.call(o) === '[object Object]' && !o.nodeType;
    }

    function extend(to, from) {
        if (!isPlainObject(from)) return to;
        for (var k in from) {
            if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
            if (hasOwn.call(from, k)) to[k] = from[k];
        }
        return to;
    }

    function now() {
        return (window.performance && performance.now) ? performance.now() : +new Date();
    }

    function prefersReducedMotion() {
        if (!window.matchMedia) return false;
        try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; }
        catch (e) { return false; }
    }

    var matchesFn = (function () {
        var p = window.Element && Element.prototype;
        return p && (p.matches || p.msMatchesSelector || p.webkitMatchesSelector || p.mozMatchesSelector || p.oMatchesSelector) || null;
    })();

    function matchesSelector(el, selector) {
        if (!el || !selector || el.nodeType !== 1 || !matchesFn) return false;
        try { return matchesFn.call(el, selector); } catch (e) { return false; }
    }

    function closestMatch(el, selector) {
        if (!selector) return null;
        while (el && el.nodeType === 1) {
            if (matchesSelector(el, selector)) return el;
            el = el.parentNode;
        }
        return null;
    }

    function closestLink(el, selector) {
        if (matchesFn) return closestMatch(el, selector);
        // Very old browsers: fall back to <a>/<area> tag walk.
        while (el && el.nodeType === 1) {
            var t = el.tagName.toLowerCase();
            if (t === 'a' || t === 'area') return el;
            el = el.parentNode;
        }
        return null;
    }

    function hasAttr(el, attr) {
        return !!(attr && el && el.getAttribute && el.getAttribute(attr) != null);
    }

    function normPort(protocol, port) {
        if ((protocol === 'http:' && port === '80') || (protocol === 'https:' && port === '443')) return '';
        return port || '';
    }

    function normPath(p) {
        p = p || '';
        return p.charAt(0) === '/' ? p : '/' + p; // old IE omits the leading slash
    }

    // Returns "#hash" when the link points into the current document, otherwise ''.
    function getSameDocumentHash(a) {
        var raw = a.getAttribute('href');
        if (raw == null || raw.indexOf('#') < 0) return '';

        // Resolved properties honour <base href>, so "#x" may point to another page.
        if (typeof a.href !== 'string' || !a.protocol) {
            return (raw.charAt(0) === '#' && raw.length > 1) ? raw : '';
        }

        var loc = window.location;
        if (a.protocol !== loc.protocol) return '';
        if (a.hostname !== loc.hostname) return '';
        if (normPort(a.protocol, a.port) !== normPort(loc.protocol, loc.port)) return '';
        if (normPath(a.pathname) !== normPath(loc.pathname)) return '';
        if ((a.search || '') !== (loc.search || '')) return '';

        var hash = a.hash || '';
        return hash.length > 1 ? hash : '';
    }

    function getTargetElement(hash) {
        if (!hash || hash.charAt(0) !== '#') return null;
        var raw = hash.slice(1);
        if (!raw) return null;

        var decoded = raw;
        try { decoded = decodeURIComponent(raw); } catch (e) {}

        var candidates = decoded === raw ? [raw] : [raw, decoded];
        for (var i = 0; i < candidates.length; i++) {
            var el = document.getElementById(candidates[i]);
            if (el) return el;
            // Legacy <a name="..."> anchors only (not form fields etc.)
            var byName = document.getElementsByName(candidates[i]);
            for (var j = 0; byName && j < byName.length; j++) {
                if (byName[j].tagName && byName[j].tagName.toLowerCase() === 'a') return byName[j];
            }
        }

        // HTML spec: "#top" scrolls to the top when no element matches.
        if (decoded.toLowerCase() === 'top') return document.documentElement;
        return null;
    }

    function getScrollY() {
        return window.pageYOffset != null ? window.pageYOffset :
            (document.documentElement && document.documentElement.scrollTop) ? document.documentElement.scrollTop :
                (document.body ? document.body.scrollTop : 0);
    }

    function getScrollX() {
        return window.pageXOffset != null ? window.pageXOffset :
            (document.documentElement && document.documentElement.scrollLeft) ? document.documentElement.scrollLeft :
                (document.body ? document.body.scrollLeft : 0);
    }

    function getMaxScrollY() {
        var de = document.documentElement;
        var body = document.body;
        var h = Math.max(de ? de.scrollHeight : 0, body ? body.scrollHeight : 0);
        var vh = window.innerHeight || (de ? de.clientHeight : 0);
        return Math.max(0, h - vh);
    }

    // "instant" bypasses `html { scroll-behavior: smooth }`, which would otherwise
    // turn every animation frame into a new smooth scroll.
    var supportsScrollBehavior = !!(document.documentElement && document.documentElement.style &&
        'scrollBehavior' in document.documentElement.style);

    function scrollToY(y) {
        if (supportsScrollBehavior) {
            try {
                window.scrollTo({ top: y, left: getScrollX(), behavior: 'instant' });
                return;
            } catch (e) {}
        }
        window.scrollTo(getScrollX(), y);
    }

    function getAbsoluteTop(el) {
        if (el === document.documentElement || el === document.body) return 0;
        var rect = el.getBoundingClientRect();
        return rect.top + getScrollY();
    }

    function clamp(n, min, max) {
        return n < min ? min : (n > max ? max : n);
    }

    function easingFn(easing, t) {
        if (typeof easing === 'function') {
            try {
                var v = +easing(t);
                return isNaN(v) ? t : v;
            } catch (e) { return t; }
        }
        if (easing === 'linear') return t;
        if (easing === 'easeInOut') {
            return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
        }
        // easeOut default
        return 1 - Math.pow(1 - t, 3);
    }

    function supportsRAF() { return !!window.requestAnimationFrame; }

    var supportsPassive = (function () {
        var supported = false;
        try {
            var opts = Object.defineProperty({}, 'passive', { get: function () { supported = true; return false; } });
            window.addEventListener('smartanchor-test', null, opts);
            window.removeEventListener('smartanchor-test', null, opts);
        } catch (e) {}
        return supported;
    })();

    function addListener(el, type, handler, passive) {
        if (el.addEventListener) el.addEventListener(type, handler, (passive && supportsPassive) ? { passive: true } : false);
        else if (el.attachEvent) el.attachEvent('on' + type, handler);
    }

    function removeListener(el, type, handler) {
        if (el.removeEventListener) el.removeEventListener(type, handler, false);
        else if (el.detachEvent) el.detachEvent('on' + type, handler);
    }

    function safeUpdateHash(hash, mode) {
        if (!hash) return;
        if (!window.history || !history.pushState) {
            window.location.hash = hash;
            return;
        }
        try {
            // Clicking the same link repeatedly should not pile up history entries.
            if (mode === 'replace' || window.location.hash === hash) history.replaceState(history.state, '', hash);
            else history.pushState(null, '', hash);
        } catch (e) {
            window.location.hash = hash;
        }
    }

    var NATIVELY_FOCUSABLE = /^(a|area|button|input|select|textarea|iframe|summary)$/i;

    function focusTarget(el, top) {
        if (!el || el === document.documentElement || el === document.body || !el.focus) return;

        var added = false;
        if (!hasAttr(el, 'tabindex') && !(NATIVELY_FOCUSABLE.test(el.tagName) && !el.disabled)) {
            el.setAttribute('tabindex', '-1');
            added = true;
        }

        try {
            el.focus({ preventScroll: true });
        } catch (e) {
            try { el.focus(); } catch (e2) {}
        }

        // Browsers without `preventScroll` scroll the element to the very top (under the header).
        if (Math.abs(getScrollY() - top) > 1) scrollToY(top);

        // Keep tabindex while focused; removing it immediately triggers focus fixup
        // (focus jumps back to <body>) in modern browsers.
        if (added) {
            var onBlur = function () {
                removeListener(el, 'blur', onBlur);
                try { el.removeAttribute('tabindex'); } catch (e3) {}
            };
            addListener(el, 'blur', onBlur);
        }
    }

    function callHook(fn, detail) {
        if (typeof fn !== 'function') return undefined;
        try { return fn(detail); } catch (e) { return undefined; }
    }

    function computeOffset(cfg, target) {
        var base = +cfg.offset || 0;

        if (typeof cfg.offset === 'function') {
            var v;
            try { v = +cfg.offset(target); } catch (e) { v = 0; }
            return isNaN(v) ? 0 : v;
        }

        if (!cfg.autoOffset || !document.querySelector) return base;

        var header = null;
        try { header = document.querySelector(cfg.headerSelector || 'header'); } catch (e2) {}
        if (!header) return base;

        // Keep it cheap: offsetHeight
        return header.offsetHeight || base;
    }

    // --- data-* attributes on the <script> tag (CSP friendly, no inline script needed)
    function toKebab(s) {
        return s.replace(/[A-Z]/g, function (c) { return '-' + c.toLowerCase(); });
    }

    function readScriptConfig(script) {
        var out = {};
        if (!script || !script.getAttribute) return out;
        for (var k in DEFAULT_CONFIG) {
            if (!hasOwn.call(DEFAULT_CONFIG, k)) continue;
            var def = DEFAULT_CONFIG[k];
            var type = typeof def;
            if (k === 'offset') type = 'number';
            if (type !== 'boolean' && type !== 'number' && type !== 'string') continue;

            var v = script.getAttribute('data-' + toKebab(k));
            if (v == null) continue;

            if (type === 'boolean') out[k] = (v === '' || v === 'true' || v === '1');
            else if (type === 'number') {
                var n = parseFloat(v);
                if (!isNaN(n)) out[k] = n;
            } else out[k] = v;
        }
        return out;
    }

    function makeConfig(userConfig) {
        var cfg = {};
        extend(cfg, DEFAULT_CONFIG);
        extend(cfg, window.SMARTANCHOR_CONFIG);
        extend(cfg, readScriptConfig(currentScript));
        extend(cfg, userConfig);
        normalizeConfig(cfg);
        return cfg;
    }

    function normalizeConfig(cfg) {
        if (typeof cfg.offset !== 'function') cfg.offset = +cfg.offset || 0;
        cfg.duration = Math.max(0, +cfg.duration || 0);
        return cfg;
    }

    // =========================
    // Core
    // =========================
    function SmartAnchor(cfg) {
        var self = this;
        this.config = cfg;
        this._anim = null;          // running animation
        this._last = null;          // { hash, target, top } for layout-shift correction
        this._ignored = null;       // { hash, time } native jump we must not correct
        this._resizeQueued = false;
        this._destroyed = false;

        this._onClick = function (e) { self._handleClick(e || window.event); };
        this._onHashChange = function () { self._handleHashChange(); };
        this._onRelayout = function () { self._queueRelayout(); };
        this._onUserInput = function () { self._cancelAnimation(); };
        this._onReady = function () { self._handleInitialHash(); };

        addListener(document, 'click', this._onClick);
        addListener(window, 'hashchange', this._onHashChange);
        addListener(window, 'resize', this._onRelayout);
        addListener(window, 'orientationchange', this._onRelayout);
        addListener(window, 'load', this._onRelayout);
        // Let the user take over while an animation is running.
        addListener(window, 'wheel', this._onUserInput, true);
        addListener(window, 'touchstart', this._onUserInput, true);
        addListener(window, 'keydown', this._onUserInput);

        if (document.readyState === 'loading') {
            addListener(document, 'DOMContentLoaded', this._onReady);
        } else {
            this._handleInitialHash();
        }
    }

    SmartAnchor.prototype._cancelAnimation = function () {
        var anim = this._anim;
        if (!anim) return;
        anim.cancelled = true;
        if (anim.raf && window.cancelAnimationFrame) window.cancelAnimationFrame(anim.raf);
        this._anim = null;
    };

    SmartAnchor.prototype._computeTop = function (target) {
        var offset = computeOffset(this.config, target);
        var top = getAbsoluteTop(target) - offset;
        return { top: Math.round(clamp(top, 0, getMaxScrollY())), offset: offset };
    };

    /**
     * Scroll to a hash ("#id") or element.
     * options: { immediate, updateHash, focus }
     * Returns true when SmartAnchor handled the scroll.
     */
    SmartAnchor.prototype.scrollTo = function (hashOrElement, options) {
        if (this._destroyed) return false;
        options = options || {};
        var cfg = this.config;

        var hash = '';
        var target = null;
        if (typeof hashOrElement === 'string') {
            hash = hashOrElement.charAt(0) === '#' ? hashOrElement : '#' + hashOrElement;
            target = getTargetElement(hash);
        } else if (hashOrElement && hashOrElement.nodeType === 1) {
            target = hashOrElement;
            hash = target.id ? '#' + target.id : '';
        }
        if (!target) return false;

        var pos = this._computeTop(target);
        var detail = { hash: hash, target: target, top: pos.top, offset: pos.offset };

        if (callHook(cfg.onBeforeScroll, detail) === false) return false;

        this._cancelAnimation();

        var self = this;
        var wantFocus = options.focus != null ? !!options.focus : !!cfg.focus;
        var finish = function () {
            self._last = { hash: hash, target: target, top: getScrollY() };
            if (wantFocus) focusTarget(target, getScrollY());
            callHook(cfg.onAfterScroll, detail);
        };

        var animate = !!cfg.animate && cfg.duration > 0 && supportsRAF() && !options.immediate &&
            !(cfg.respectReducedMotion && prefersReducedMotion());

        var fromY = getScrollY();
        if (animate && Math.abs(fromY - pos.top) > 1) {
            this._animate(fromY, pos.top, finish);
        } else {
            scrollToY(pos.top);
            finish();
        }

        var doUpdate = options.updateHash != null ? !!options.updateHash : !!cfg.updateHash;
        if (doUpdate && hash) safeUpdateHash(hash, cfg.historyMode);

        return true;
    };

    SmartAnchor.prototype._animate = function (fromY, toY, done) {
        var cfg = this.config;
        var self = this;
        var start = now();
        var diff = toY - fromY;
        var anim = { cancelled: false, raf: 0 };
        this._anim = anim;
        this._last = null;

        function step() {
            if (anim.cancelled) return;
            var t = (now() - start) / cfg.duration;
            t = t >= 1 ? 1 : (t < 0 ? 0 : t);
            scrollToY(fromY + diff * easingFn(cfg.easing, t));
            if (t < 1) {
                anim.raf = window.requestAnimationFrame(step);
            } else {
                if (self._anim === anim) self._anim = null;
                done();
            }
        }
        anim.raf = window.requestAnimationFrame(step);
    };

    SmartAnchor.prototype._shouldIgnoreLink = function (a, origin) {
        var cfg = this.config;
        if (hasAttr(a, cfg.ignoreAttr)) return true;
        if (cfg.ignoreWithin && closestMatch(origin, cfg.ignoreWithin)) return true;
        return false;
    };

    SmartAnchor.prototype._handleClick = function (e) {
        if (!e || this._destroyed) return;
        if (e.defaultPrevented || e.returnValue === false) return;
        if (e.button != null && e.button !== 0) return; // left click only
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;

        var cfg = this.config;
        var origin = e.target || e.srcElement;
        if (origin && origin.nodeType === 3) origin = origin.parentNode; // old Safari: text node
        var a = closestLink(origin, cfg.selector);
        if (!a) return;

        // Links that open elsewhere / download keep their native behaviour.
        var targetAttr = a.getAttribute('target');
        if (targetAttr && targetAttr.toLowerCase() !== '_self') return;
        if (hasAttr(a, 'download')) return;
        if (cfg.exclude && matchesSelector(a, cfg.exclude)) return;

        var hash = getSameDocumentHash(a);
        if (!hash) return;

        if (this._shouldIgnoreLink(a, origin)) {
            this._ignored = { hash: hash, time: now() };
            return;
        }

        var did = this.scrollTo(hash, { immediate: false, updateHash: false });
        if (!did) return;

        if (e.preventDefault) e.preventDefault();
        else e.returnValue = false;

        if (cfg.updateHash) safeUpdateHash(hash, cfg.historyMode);
    };

    // Native fragment jump puts the target exactly at the viewport top.
    function isAtViewportTop(target) {
        if (!target || target === document.documentElement) return false;
        return Math.abs(target.getBoundingClientRect().top) < 2;
    }

    SmartAnchor.prototype._handleHashChange = function () {
        if (this._destroyed || !this.config.handleHashChange) return;
        var hash = window.location.hash;
        var ign = this._ignored;
        this._ignored = null;
        if (ign && ign.hash === hash && now() - ign.time < 1000) return;

        // Browser-initiated navigations (URL bar) may scroll after the event: wait a frame.
        var self = this;
        var check = function () {
            if (self._destroyed || window.location.hash !== hash) return;
            var target = getTargetElement(hash);
            // Back/forward restores the saved scroll position: leave it alone.
            if (!isAtViewportTop(target)) return;
            self.scrollTo(hash, { immediate: true, updateHash: false });
        };
        if (supportsRAF()) window.requestAnimationFrame(function () { setTimeout(check, 0); });
        else setTimeout(check, 16);
    };

    SmartAnchor.prototype._handleInitialHash = function () {
        var self = this;
        var hash = window.location.hash;
        if (!hash || hash.length < 2) return;

        // 1 tick delay to let the browser perform its own jump first
        setTimeout(function () {
            if (self._destroyed) return;
            var target = getTargetElement(hash);
            if (!target) return;
            // Skip when the browser restored a different position (reload / back-forward).
            if (getScrollY() !== 0 && !isAtViewportTop(target)) return;
            self.scrollTo(hash, { immediate: true, updateHash: false });
        }, 0);
    };

    SmartAnchor.prototype._queueRelayout = function () {
        if (this._resizeQueued || this._destroyed) return;
        var self = this;
        this._resizeQueued = true;
        var run = function () {
            self._resizeQueued = false;
            self.refresh();
        };
        if (supportsRAF()) window.requestAnimationFrame(run);
        else setTimeout(run, 16);
    };

    /**
     * Re-apply the correction for the last anchor after layout changes
     * (resize, image loading, ...), but only if the user hasn't scrolled away.
     */
    SmartAnchor.prototype.refresh = function () {
        var last = this._last;
        if (!last || this._anim || this._destroyed) return;
        if (Math.abs(getScrollY() - last.top) > 2 || !last.target.parentNode) {
            this._last = null;
            return;
        }
        var pos = this._computeTop(last.target);
        if (Math.abs(pos.top - last.top) > 1) scrollToY(pos.top);
        last.top = getScrollY();
    };

    /** Merge new options into the running instance. */
    SmartAnchor.prototype.update = function (newConfig) {
        extend(this.config, newConfig);
        normalizeConfig(this.config);
        return this;
    };

    /** Remove all listeners and stop any animation. */
    SmartAnchor.prototype.destroy = function () {
        if (this._destroyed) return;
        this._destroyed = true;
        this._cancelAnimation();
        this._last = null;
        removeListener(document, 'click', this._onClick);
        removeListener(document, 'DOMContentLoaded', this._onReady);
        removeListener(window, 'hashchange', this._onHashChange);
        removeListener(window, 'resize', this._onRelayout);
        removeListener(window, 'orientationchange', this._onRelayout);
        removeListener(window, 'load', this._onRelayout);
        removeListener(window, 'wheel', this._onUserInput);
        removeListener(window, 'touchstart', this._onUserInput);
        removeListener(window, 'keydown', this._onUserInput);
        if (smartAnchor.instance === this) smartAnchor.instance = null;
    };

    // =========================
    // Public
    // =========================
    /**
     * Initialise SmartAnchor. Calling it again replaces the previous instance
     * (prevents double handling when autoInit and manual init are mixed).
     */
    function smartAnchor(userConfig) {
        if (smartAnchor.instance) smartAnchor.instance.destroy();
        var inst = new SmartAnchor(makeConfig(userConfig));
        smartAnchor.instance = inst;
        return inst;
    }

    smartAnchor.version = VERSION;
    smartAnchor.instance = null;
    smartAnchor.defaults = DEFAULT_CONFIG;

    window.smartAnchor = smartAnchor;
    if (typeof module === 'object' && module && module.exports) module.exports = smartAnchor;

    // Optional auto init (recommended for "drop-in")
    var globalCfg = isPlainObject(window.SMARTANCHOR_CONFIG) ? window.SMARTANCHOR_CONFIG : null;
    var scriptCfg = readScriptConfig(currentScript);
    var auto = hasOwn.call(scriptCfg, 'autoInit') ? scriptCfg.autoInit : !!(globalCfg && globalCfg.autoInit);
    if (auto) smartAnchor();

})(typeof window !== 'undefined' ? window : null, typeof document !== 'undefined' ? document : null);
