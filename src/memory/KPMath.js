import {FunctionContext} from "./FunctionContext.js";

export class KPMath {
    constructor() {

        throw new Error("KPMath is a static class and cannot be instantiated.");
    }

    static utility = {
        find : function (keyPath, k, afterK) {

            if (typeof keyPath !== 'string' || typeof k !== 'string') return null

            let startIdx = keyPath.indexOf(k)
            if (startIdx === -1) return null

            if (!afterK) return null

            let afterIdx = keyPath.indexOf(afterK, startIdx + k.length)
            if (afterIdx === -1) return keyPath.substring( startIdx + k.length )

            return keyPath.substring( startIdx + k.length, afterIdx )

        }
        ,
        /**
         * Splits a keyPath into structured components.
         * @param {string} keyPath - The key path string.
         * @returns {Array} - Array of structured key segments.
         */
        splitKeyPath : function (keyPath) {
            return keyPath.split(';')
                .filter(Boolean) // Remove empty segments
                .map(segment => {
                    let [address, keys] = segment.split('|');
                    return { address, keys: keys.split(',') };
                });
        } ,

        /**
         * Finds all nested key paths under a given parent key.
         * @param {string} parentKey - The parent key to search for.
         * @param {string} keyPath - The key path string.
         * @returns {Array} - Array of nested key paths.
         */
		 
		 
		 // In KPMath.utility
getNestKeyProperties : function (parentKey, keyPath) {
    if (typeof keyPath !== 'string') return [];
    // Split into {address, keys[]} segments
    const segments = KPMath.utility.splitKeyPath(keyPath);

    // Build an index map: address -> Set(keys)
    const map = new Map();
    for (const { address, keys } of segments) {
        map.set(address, new Set(keys));
    }

    // BFS down from parentKey, collecting fully-qualified children
    const results = [];
    function walk(prefix) {
        const addr = prefix === '' ? '0' : `${prefix}+1`;
        const children = map.get(addr);
        if (!children) return;
        for (const child of children) {
            const fq = prefix === '' ? child : `${prefix}.${child}`;
            results.push(fq);
            walk(fq); // descend
        }
    }

    if (!parentKey || parentKey === '0') {
        // start at root
        walk('');
    } else {
        walk(parentKey);
    }
    return results;
}
	 }

    static ContextProfiles = {
        // Contextualizer context profiles
        key: {
            id: 'KEY-CONTEXT',
            parameters: { object: 'object', parentkey: 'parentkey', depth: 'depth', keymap: 'keymap', keypaths: 'keypath' },
            intentions: { keymap: 'keymap', keypath: 'keypath', all: 'all' },
            index_keys : { parameters : [ 'object' ] },
            shortCircuit: true
        },
        // derive function context profiles
        div: {
            id: 'KEY-PATH-DIV',
            parameters: ['keypathA', 'keypathB'],
            shortCircuit: true
        },
        diff: {
            id: 'KEY-PATH-DIFF',
            parameters: ['keystructure', 'key'],
            shortCircuit: true
            // a default function optimatization that enables deep memoization assuming a function F(x) is
            // 1-to-1

        }
    }

    static keyContextualizer( obj, context = undefined ){

        //
        if ( !context )
            context = new FunctionContext(KPMath.ContextProfiles.key)
                .engage({intent: KPMath.ContextProfiles.key.intentions.all} )

        let parentKey = context.use(KPMath.ContextProfiles.key.parameters.parentkey) || ""
        let depth = context.use(KPMath.ContextProfiles.key.parameters.depth) || 0
        let keyMap = context.use(KPMath.ContextProfiles.key.parameters.keymap) || {}
        let keyPaths = context.use(KPMath.ContextProfiles.key.parameters.keypaths) || []

        context.define( {
            parameters : {
                [ KPMath.ContextProfiles.key.parameters.object ] : obj,
                [ KPMath.ContextProfiles.key.parameters.parentkey ] : parentKey,
                [ KPMath.ContextProfiles.key.parameters.depth ] : depth,
                [ KPMath.ContextProfiles.key.parameters.keymap ] : keyMap,
                [ KPMath.ContextProfiles.key.parameters.keypaths ] : keyPaths }
        } )


        if (typeof obj !== "object" || obj === null) return "";

        let keys = Object.keys(obj);
        let rootAddress = depth === 0 ? "0" : `@${parentKey}+${depth}`;

        if (depth === 0) {
            keyPaths.push(`${rootAddress}|${keys.join(",")}`);
        }

        for (const key of keys) {
            let fullKey = parentKey ? `${parentKey}.${key}` : key;
            let keyEntry = `@${parentKey}+${depth + 1}|${key}`;
            keyPaths.push(keyEntry);

            if (typeof obj[key] === "object" && obj[key] !== null) {
                const engagementContract = {
                    parameters : {
                        [ KPMath.ContextProfiles.key.parameters.parentkey ] : fullKey,
                        [ KPMath.ContextProfiles.key.parameters.depth ] : depth + 1,
                        [ KPMath.ContextProfiles.key.parameters.keymap ] : keyMap,
                        [ KPMath.ContextProfiles.key.parameters.keypaths ] : keyPaths },
                    intent : context.intent() }
                KPMath.keyContextualizer( obj[key], context.extend( KPMath.ContextProfiles.key, engagementContract ) )
                //this.buildKeyMetadata(obj[key], fullKey, depth + 1, keyMap, keyPaths, isGeneratingMap);
            }
        }

        if (depth === 0) {
            // Process collected key paths into structured keyMap
            keyPaths.forEach(entry => {
                if (!entry) return;
                const [keyAddr, keyList] = entry.split('|');

                let address = keyAddr.includes('@') ? keyAddr.split('+')[0].substring(1) : keyAddr;
                if (!address) return;

                keyMap[address] = keyMap[address] || [];
                keyMap[address].push(keyList);
            });

            const intent = context.intent()

            const keymap = keyMap;
            const keypath =
                intent.includes( KPMath.ContextProfiles.key.intentions.keypath )
                || intent.includes( KPMath.ContextProfiles.key.intentions.all )
                    ? Object.entries(keyMap)
                        .map(([k, v]) => (isNaN(Number(k)) ? `${k}+1|${v.join(",")}` : `${k}|${v.join(",")}`))
                        .join(";") : '' ;

            const intent_precessor = (c, cK, cKVal, shouldResolve=true) => {
                console.log(`Processing intent ${cK}`)
                c.add(cK, cKVal)
                c.cache()
                if (shouldResolve) return c.resolve({ [cK] : cKVal });
            }

            if ( intent.includes( KPMath.ContextProfiles.key.intentions.keymap ) ) return intent_precessor( context, 'keymap', keyMap );
            else if ( intent.includes( KPMath.ContextProfiles.key.intentions.keypath ) ) return intent_precessor(context, 'keypath', keypath);
            else if ( intent.includes( KPMath.ContextProfiles.key.intentions.all ) ){
                intent_precessor( context, 'keymap', keymap , false)
                intent_precessor( context, 'keypath', keypath , false)
                // Add contextual insights
                context.addInsight( 'intent', KPMath.ContextProfiles.key.intentions.keypath, (i, c) => {
                    return intent_precessor( context, 'keypath', keypath )
                } )
                context.addInsight( 'intent', KPMath.ContextProfiles.key.intentions.keymap, (i, c) => {
                    return intent_precessor( context, 'keypath', keymap );
                } )
                return context.resolve({keypath : keypath , keymap : keymap})
            }


        }

        return context.resolve(keyPaths.join(";"));
    }

    static deriveKeyPath(obj, context=undefined){

        let kpContext;
        if (context && context.derivesFrom( KPMath.ContextProfiles.key.signature ) ) kpContext = context
        else kpContext = new FunctionContext( KPMath.ContextProfiles.key)
        this.keyContextualizer( obj, kpContext.engage({ intent : KPMath.ContextProfiles.key.intentions.keypath }) )
        const traces = kpContext.trace( { parameters : { object : obj } } ) // { sort : FunctionContext.options.trace.sort.latest }
        if (traces.length === 0) return ''
        return traces.shift().context.keypath || ''
    }

    /**
     * Resolves an object's key paths into a structured format.
     * @param {Object} obj - The object to extract key paths from.
     * @param {string} parentKey - The key path of the parent (for recursion).
     * @param {number} depth - The depth of the current traversal.
     * @returns {string} - The resolved key path representation.
     */

    static buildKeyMetadata(obj, parentKey = "", depth = 0, keyMap = {}, keyPaths = [], isGeneratingMap = false) {
        if (typeof obj !== "object" || obj === null) return "";

        let keys = Object.keys(obj);
        let rootAddress = depth === 0 ? "0" : `@${parentKey}+${depth}`;

        if (depth === 0) {
            keyPaths.push(`${rootAddress}|${keys.join(",")}`);
        }

        for (const key of keys) {
            let fullKey = parentKey ? `${parentKey}.${key}` : key;
            let keyEntry = `@${parentKey}+${depth + 1}|${key}`;
            keyPaths.push(keyEntry);

            if (typeof obj[key] === "object" && obj[key] !== null) {
                this.buildKeyMetadata(obj[key], fullKey, depth + 1, keyMap, keyPaths, isGeneratingMap);
            }
        }

        if (depth === 0) {
            // Process collected key paths into structured keyMap
            keyPaths.forEach(entry => {
                if (!entry) return;
                const [keyAddr, keyList] = entry.split('|');

                let address = keyAddr.includes('@') ? keyAddr.split('+')[0].substring(1) : keyAddr;
                if (!address) return;

                keyMap[address] = keyMap[address] || [];
                keyMap[address].push(keyList);
            });

            if (isGeneratingMap) {
                return keyMap;
            } else {
                return Object.entries(keyMap)
                    .map(([k, v]) => (isNaN(Number(k)) ? `${k}+1|${v.join(",")}` : `${k}|${v.join(",")}`))
                    .join(";");
            }
        }

        return keyPaths.join(";");
    }

    static generateKeyMap(obj) {
        return this.buildKeyMetadata(obj, "", 0, {}, [], true);
    }

    static generateKeyPath(obj) {
        return this.buildKeyMetadata(obj);
    }

    static generateSemanticHash(obj) {

        const obj_km = this.buildKeyMetadata(obj, "", 0, {}, [], true);
        const obj_kp = this.buildKeyMetadata(obj);
        return obj_kp
    }

    /**
     * Converts a KeyPath string into a KeyMap object.
     * @param {string} keyPath - The structured KeyPath representation.
     * @returns {object} - The corresponding KeyMap.
     */
    static keyPathToKeyMap(keyPath) {
        if (typeof keyPath !== 'string' || !keyPath.includes('|')) return {};

        const keyMap = {};
        const segments = keyPath.split(";").filter(Boolean);

        for (const segment of segments) {
            const [address, keys] = segment.split("|");
            if (!address || !keys) continue;

            keyMap[address] = keys.split(",");
        }

        return keyMap;
    }
    /**
     * Converts a KeyMap object into a KeyPath string.
     * @param {object} keyMap - The structured KeyMap representation.
     * @returns {string} - The corresponding KeyPath.
     */
    static keyMapToKeyPath(keyMap) {
        if (typeof keyMap !== 'object' || !keyMap) return "";

        return Object.entries(keyMap)
            .map(([address, keys]) => `${address}|${keys.join(",")}`)
            .join(";");
    }

    static div( keyStruct, key, context = undefined ){

        // if ( context.define( { p1 : p1, p2 : p2  } ).exist ) return context.recover()


        let keyMap;
        let keypath;
        let contextDef;

        if (typeof keyStruct === 'string'){
            keypath = keyStruct
            if ( context ) {
                contextDef = context.define( {keystructure: keypath, key: key} )
                keyMap = contextDef.cacheAvailable ? true : KPMath.keyPathToKeyMap(keypath)
            } else keyMap = KPMath.keyPathToKeyMap(keypath)

        } else if (typeof keyStruct === 'object'){
            keyMap=keyStruct
            keypath = KPMath.keyMapToKeyPath(keyMap)
        }

        // INTENTIONAL CONTEXTUAL LAG TO ENABLE BETTER CACHE MAPPING
        if (context){
            contextDef = contextDef || context.define( { keystructure : keypath, key : key  } )
            if ( contextDef.cacheAvailable ) return context.recover()
        }

        const results = []
        function recurse(prefix){
            const children = keyMap[`${prefix}+1`]
            if(!children) return

            for(const child of children){
                const fullKey = prefix === '0' ? child : `${prefix}.${child}` ;
                results.push( fullKey )
                recurse(fullKey)
            }

        }

        recurse(key)


        if (context){
            context.disengage( { cache: results, resolve: results } )
        }
        return results
    }

    /**
     * Computes the difference between two key paths.
     * @param {string} pathA - The first key path.
     * @param {string} pathB - The second key path.
     * @returns {number} - 0 (cohesive subset), 1 (partial overlap), ∞ (total disparity).
     * @context {number} diffCount
     * @context {array:strings} diffs
     */


    /**
     * Validates if all keys in the keyPath exist in the object.
     */
    static validateObjectStructure(obj, keyPath) {
        const keyMap = this.keyPathToKeyMap(keyPath);
        for (const [addr, keys] of Object.entries(keyMap)) {
            const depth = addr === '0' ? 0 : parseInt(addr.split('+')[1]);
            const pathSegments = addr === '0' ? [] : addr.split('.');
            let current = obj;
            for (const segment of pathSegments) {
                if (!(segment in current)) return false;
                current = current[segment];
            }
            for (const key of keys) {
                if (!(key in current)) return false;
            }
        }
        return true;
    }

    /**
     * Extracts a subset of the object that matches the keyPath structure.
     */
    static extractSubset(obj, keyPath) {
        const keyMap = this.keyPathToKeyMap(keyPath);
        const output = {};

        function setDeep(target, path, value) {
            const parts = path.split('.');
            let curr = target;
            for (let i = 0; i < parts.length - 1; i++) {
                if (!curr[parts[i]]) curr[parts[i]] = {};
                curr = curr[parts[i]];
            }
            curr[parts[parts.length - 1]] = value;
        }

        for (const [addr, keys] of Object.entries(keyMap)) {
            let path = addr === '0' ? [] : addr.split('.');
            let ref = obj;
            let exists = true;

            for (const segment of path) {
                if (!(segment in ref)) { exists = false; break; }
                ref = ref[segment];
            }

            if (!exists) continue;

            for (const key of keys) {
                if (ref && key in ref) {
                    setDeep(output, [...path, key].join('.'), ref[key]);
                }
            }
        }

        return output;
    }

    static diff(kpA, kpB, context = undefined ) {

        // Define Contextual Parameters and review cache

        if (context){
            context.useparameter('keypathA',kpA)
            context.useparameter('keypathB',kpB)
            if ( context.complete() ) return context.recover() // returns cached object or undefined
        }

        // if ( context.define( { p1 : p1, p2 : p2  } ).exist ) return context.recover()

        if (!kpA || !kpB) return context.resolve(Infinity) // returns resolution statement

        const keysA = new Map();
        const keysB = new Map();

        // Parse KeyPaths into structured maps
        KPMath.utility.splitKeyPath(kpA).forEach(({ address, keys }) => keysA.set(address, new Set(keys)));
        KPMath.utility.splitKeyPath(kpB).forEach(({ address, keys }) => keysB.set(address, new Set(keys)));

        let totalDiff = 0;
        const totalDiffs = []
        let TOP_LEVEL_KEYS = []

        // Iterate through keys in kpA
        for (const [address, keySetA] of keysA.entries()) {

            if (address==='0') TOP_LEVEL_KEYS= [...TOP_LEVEL_KEYS, ...Array.from(keySetA) ]
            if (!keysB.has(address)) {
                totalDiff += keySetA.size; // Entire structure at this address is unique to A
            } else {
                const keySetB = keysB.get(address);
                const diff = [...keySetA].filter(k => !keySetB.has(k))
                const diffCount = diff.length;
                if (diffCount > 0) {
                    totalDiff += diffCount;
                    totalDiffs.push(...diff)
                }
            }
        }

        // Iterate through keys in kpB (to catch unique structures in B)
        for (const [address, keySetB] of keysB.entries()) {
            TOP_LEVEL_KEYS= [...TOP_LEVEL_KEYS, ...Array.from(keySetB) ]
            if (!keysA.has(address)) {
                totalDiff += keySetB.size;
            } else {
                const keySetA = keysA.get(address);
                const diff = [...keySetB].filter(k => !keySetA.has(k))
                const diffCount = diff.length;
                if (diffCount > 0) {
                    totalDiff += diffCount;
                    totalDiffs.push(...diff)
                }
            }
        }

        totalDiff = totalDiffs.length

        const DIV_CONTEXT = new FunctionContext({
            id: 'KEY-PATH-DIV',
            parameters : [ 'keystructure', 'key'],
            shortCircuit : true
            // a default function optimatization that enables deep memoization assuming a function F(x) is
            // 1-to-1
        })

        const DIFF_CONTEXT_SCHEMA = {
            id: 'KEY-PATH-DIFF',
            parameters : [ 'keystructure', 'key'],
            shortCircuit : true
            // a default function optimatization that enables deep memoization assuming a function F(x) is
            // 1-to-1
        }

        totalDiffs.forEach( k => {
            if ( !TOP_LEVEL_KEYS.includes(k) ){
                const primeKeyPath = kpA.indexOf( `${k}+1` ) !== -1 ? kpA : kpB;
                // FIND NEAREST ROOT KEY
                const SEG_1 = primeKeyPath.substring(0, primeKeyPath.indexOf(`.${k}+1`) )
                const SEG_2 = SEG_1.lastIndexOf(';')
                const SEG_3 = SEG_1.substring(SEG_2 + 1)
                const NEAREST_PARENT = SEG_3
                console.log(`NEAREST PARENT OF K(${k}) is ${NEAREST_PARENT}`)
                //const frac = KPMath.div( primeKeyPath, `${NEAREST_PARENT}.${k}`, DIV_CONTEXT.engage() )
                const frac = KPMath.div( primeKeyPath, `${NEAREST_PARENT}.${k}`, context ? context.extend({schema : DIFF_CONTEXT_SCHEMA}) : context )
                console.log(`K-FRAC ${frac}`)
                totalDiff += frac.length - 1
            }
        } )

        // ENABLE CONTEXTUAL AWARENESS
        // Provide contextual information, cache the results, and disengage
        if (context) {
            context.add('diff', totalDiffs)
            context.add('diffCount', totalDiff)
            context.cache(totalDiff)
            context.disengage( )
        }

        return totalDiff === 0 ? 0 : totalDiff;
    }

	static compareKeyPath(pathA, pathB) {
    if (pathA === pathB) return true;
    if (!pathA || !pathB) return false;

    const segsA = this.utility.splitKeyPath(pathA);
    const segsB = this.utility.splitKeyPath(pathB);

    // same number of addresses?
    if (segsA.length !== segsB.length) return false;

    // build address -> sortedKeyString
    const canon = segs => {
        const m = new Map();
        for (const { address, keys } of segs) {
            const sorted = [...new Set(keys)].sort().join(',');
            m.set(address, sorted);
        }
        return m;
    };
    const a = canon(segsA);
    const b = canon(segsB);

    if (a.size !== b.size) return false;
    for (const [addr, keys] of a.entries()) {
        if (!b.has(addr) || b.get(addr) !== keys) return false;
    }
    return true;
}

    /**
     * Merges two key paths into a unified structure.
     * @param {string} pathA - The first key path.
     * @param {string} pathB - The second key path.
     * @returns {string} - The merged key path.
     */
	 
static mergeKeyPaths(pathA, pathB) {
    if (!pathA && !pathB) return '';
    if (!pathA) return pathB;
    if (!pathB) return pathA;

    const segsA = this.utility.splitKeyPath(pathA);
    const segsB = this.utility.splitKeyPath(pathB);
    const map = new Map();

    const add = ({ address, keys }) => {
        if (!map.has(address)) map.set(address, new Set());
        const s = map.get(address);
        for (const k of keys) s.add(k);
    };
    segsA.forEach(add); segsB.forEach(add);

    // normalize to deterministic ordering
    const out = [];
    for (const [addr, set] of map.entries()) {
        const keys = [...set].sort().join(',');
        out.push(`${addr}|${keys}`);
    }
    // keep address order stable: root first, then lexicographic
    out.sort((A, B) => {
        const aAddr = A.split('|')[0], bAddr = B.split('|')[0];
        if (aAddr === '0' && bAddr !== '0') return -1;
        if (bAddr === '0' && aAddr !== '0') return 1;
        return aAddr.localeCompare(bAddr);
    });

    return out.join(';');
}

/**
     * Extracts the key path values from an object.
     * @param {Object} obj - The object to extract values from.
     * @param {string} keyPath - The key path string.
     * @returns {any} - The value at the specified key path.
     */
	 

static extractKeyPathValue(obj, fqKey) {
    if (!obj || typeof fqKey !== 'string' || !fqKey.length) return undefined;
    const parts = fqKey.split('.');
    let cur = obj;
    for (const p of parts) {
        if (cur == null || typeof cur !== 'object' || !(p in cur)) return undefined;
        cur = cur[p];
    }
    return cur;
}

	 
}


export class KPOperations {
    constructor() {
        throw new Error("KPOperations is a static class and cannot be instantiated.");
    }

    static diffKeyPath(keyPathA, keyPathB, context = undefined) {
        // Wrap KPMath.diff but return structured report for diagnostics/UX
        const diffCount = KPMath.diff(keyPathA, keyPathB, context);
        const aOnly = [];
        const bOnly = [];

        const segsA = KPMath.utility.splitKeyPath(keyPathA);
        const segsB = KPMath.utility.splitKeyPath(keyPathB);
        const mapA = new Map(); const mapB = new Map();

        const fill = (segs, map) => {
            for (const { address, keys } of segs) {
                map.set(address, new Set(keys));
            }
        };
        fill(segsA, mapA); fill(segsB, mapB);

        // collect differences at each address
        for (const [addr, setA] of mapA.entries()) {
            const setB = mapB.get(addr) || new Set();
            for (const key of setA) if (!setB.has(key)) aOnly.push({ address: addr, key });
        }
        for (const [addr, setB] of mapB.entries()) {
            const setA = mapA.get(addr) || new Set();
            for (const key of setB) if (!setA.has(key)) bOnly.push({ address: addr, key });
        }

        return {
            diffCount,
            aOnly,
            bOnly,
            equivalent: diffCount === 0
        };
    }

    static pruneObject(obj, keyPath) {
        if (!obj || typeof obj !== 'object') return {};
        const keyMap = KPMath.keyPathToKeyMap(keyPath);
        const out = {};

        const setDeep = (t, path, val) => {
            const parts = path.split('.');
            let cur = t;
            for (let i = 0; i < parts.length - 1; i++) {
                cur[parts[i]] = cur[parts[i]] || {};
                cur = cur[parts[i]];
            }
            cur[parts[parts.length - 1]] = val;
        };

        for (const [addr, keys] of Object.entries(keyMap)) {
            const path = addr === '0' ? [] : addr.split('.');
            let ref = obj;
            let ok = true;
            for (const seg of path) {
                if (!(seg in ref)) { ok = false; break; }
                ref = ref[seg];
            }
            if (!ok) continue;
            for (const k of keys) {
                if (k in ref) setDeep(out, [...path, k].join('.'), ref[k]);
            }
        }
        return out;
    }

    static validateObjectStructure(obj, keyPath) {
        return KPMath.validateObjectStructure(obj, keyPath);
    }

    static applyTransformation(obj, transformations = {}) {
        // transformations: { 'a.b.c': newValue, 'x.y': fn(old) | value, ... }
        const clone = JSON.parse(JSON.stringify(obj ?? {}));

        const setDeep = (t, path, val) => {
            const parts = path.split('.');
            let cur = t;
            for (let i = 0; i < parts.length - 1; i++) {
                cur[parts[i]] = cur[parts[i]] || {};
                cur = cur[parts[i]];
            }
            cur[parts[parts.length - 1]] = val;
        };

        for (const [fqKey, v] of Object.entries(transformations)) {
            const current = KPMath.extractKeyPathValue(clone, fqKey);
            const newVal = typeof v === 'function' ? v(current) : v;
            setDeep(clone, fqKey, newVal);
        }
        return clone;
    }

    static extractSubset(obj, keyPath) {
        return KPMath.extractSubset(obj, keyPath);
    }
}

// EXAMPLE 1 — nested properties & diff
const o1 = { a:{ b:{ c:1 }, d:1 }, x:1 };
const o2 = { a:{ b:{ c:1, e:2 } }, x:1, y:2 };

const kp1 = KPMath.generateKeyPath(o1);
const kp2 = KPMath.generateKeyPath(o2);

console.log('kp1:', kp1);
console.log('kp2:', kp2);

console.log('nest under a.b =>', KPMath.utility.getNestKeyProperties('a.b', kp2));
// e.g. ["a.b.c","a.b.e"]

console.log('compare:', KPMath.compareKeyPath(kp1, kp2)); // false
console.log('merge:', KPMath.mergeKeyPaths(kp1, kp2));    // unified keypath

console.log('diffReport:', KPOperations.diffKeyPath(kp1, kp2));

console.log('subset(o2,kp1):', KPOperations.extractSubset(o2, kp1));
console.log('prune(o2,kp1):', KPOperations.pruneObject(o2, kp1)); // EXAMPLE 2 — applyTransformation + validate
const base = { user:{ profile:{ name:'Ada', age:36 }, flags:{ admin:false } }, meta:{ ver:1 } };
const baseKP = KPMath.generateKeyPath(base);

const updated = KPOperations.applyTransformation(base, {
  'user.profile.age': v => v + 1,
  'user.flags.admin': true,
  'meta.ver': 2
});

console.log('updated:', updated);
console.log('structure ok?', KPOperations.validateObjectStructure(updated, baseKP)); // true
console.log('get name:', KPMath.extractKeyPathValue(updated, 'user.profile.name')); // 'Ada'

module.exports = {
    KPMath, KPOperations
}