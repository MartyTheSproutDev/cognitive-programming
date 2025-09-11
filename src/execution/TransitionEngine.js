// TransitionEngine.js
class TransitionEngine {
    constructor(emitter, initialState = {}, opts = {}) {
        this.emitter = emitter;     // your EventEmitter (on/off/trigger)
        this.state = JSON.parse(JSON.stringify(initialState));
        this.rules = new Map();     // id -> rule
        this.debounceMs = opts.debounceMs || 0;
        this._timer = null;
    }

    // --- helpers ---
    static get(path, obj) {
        return path.split('.').reduce((a, k) => (a == null ? a : a[k]), obj);
    }
    static set(path, obj, val) {
        const keys = path.split('.');
        let ref = obj;
        for (let i = 0; i < keys.length - 1; i++) {
            ref[keys[i]] = ref[keys[i]] || {};
            ref = ref[keys[i]];
        }
        ref[keys[keys.length - 1]] = val;
    }

    // --- API ---
    add(id, rule) {               // { whenAll?:[], whenAny?:[], guard?:(s)=>bool, onFire?:(ctx)=>void }
        this.rules.set(id, rule);
        return this;
    }

    set(path, value) {
        TransitionEngine.set(path, this.state, value);
        this._scheduleEval();
        return this;
    }

    patch(obj, basePath = '') {
        const walk = (o, pfx) => {
            for (const [k, v] of Object.entries(o)) {
                const path = pfx ? `${pfx}.${k}` : k;
                if (v && typeof v === 'object' && !Array.isArray(v)) walk(v, path);
                else this.set(path, v);
            }
        };
        walk(obj, basePath);
        return this;
    }

    evaluate() {
        for (const [id, rule] of this.rules.entries()) {
            const allOk = (rule.whenAll || []).every(p => Boolean(TransitionEngine.get(p, this.state)));
            const anyOk = (rule.whenAny || []).length === 0
                ? true
                : (rule.whenAny || []).some(p => Boolean(TransitionEngine.get(p, this.state)));
            const guardOk = rule.guard ? !!rule.guard(this.state) : true;

            if (allOk && anyOk && guardOk) {
                // fire once per evaluation tick
                this.emitter.trigger(id, { id, state: this.state });
                if (typeof rule.onFire === 'function') {
                    rule.onFire({ id, state: this.state, emitter: this.emitter });
                }
            }
        }
    }

    _scheduleEval() {
        if (!this.debounceMs) return this.evaluate();
        clearTimeout(this._timer);
        this._timer = setTimeout(() => this.evaluate(), this.debounceMs);
    }
}

module.exports = { TransitionEngine };