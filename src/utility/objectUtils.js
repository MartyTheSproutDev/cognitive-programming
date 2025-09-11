// objectUtils.js

export function deobfuscate(obj, value) {
    // Iterate through the keys of the object
    for (let key in obj) {
        // Check if the current value matches the provided value
        if (obj.hasOwnProperty(key) && obj[key] === value) {
            return key;  // Return the key if a match is found
        }
    }
    return null;  // Return null if no match is found
}


export function inverseObject(obj) {
    const retObj = {};
    for (const [k, v] of Object.entries(obj)) {
        retObj[k] = v;
        retObj[v] = k;
        //const valueIsSymbol = typeof retObj[k] === 'symbol' ? true : false;
        //if ( valueIsSymbol ){}

        //map.set(v, k);
    }

    //console.log("Inverse Object: ", retObj);
    return retObj;
}

export function isObject(obj) {
    return obj && typeof obj === 'object' && !Array.isArray(obj);
}

export function deepCopyJSON(obj) {
    return JSON.parse(JSON.stringify(obj));
}

export function mergeWithSchema(target, base) {
    const result = deepCopyJSON(base);

    function merge(target, base, result) {
        for (const key in base) {
            if (isObject(base[key])) {
                result[key] = isObject(target[key]) ? deepCopyJSON(target[key]) : deepCopyJSON(base[key]);
                merge(target[key] || {}, base[key], result[key]);
            } else if (key in target) {
                result[key] = target[key];
            }
        }
    }

    merge(target, base, result);
    return result;
}

export function deepCopy(obj, onlyKeys = []) {
    if (obj === null || typeof obj !== 'object') {
        return obj;
    }

    if (Array.isArray(obj)) {
        return obj.map((item) => deepCopy(item));
    }

    const newObj = {};
    for (const key in obj) {
        if (onlyKeys.length > 0 && !onlyKeys.includes(key)) continue;
        if (Object.hasOwnProperty.call(obj, key)) {
            newObj[key] = deepCopy(obj[key]);
        }
    }
    return newObj;
}

module.exports = {
    deobfuscate,deepCopy,deepCopyJSON,isObject, inverseObject, mergeWithSchema
}