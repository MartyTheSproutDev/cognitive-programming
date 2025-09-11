
class Watcher {

    static functionRegistry = new Map(); // Maps classes to registered functions
    static propertyRegistry = new Map(); // Maps classes to registered properties


    static lockedProperties = new Map();
    static lockedSymbols = new Set();

    static GET_OPERATION_SYM = Symbol('WATCHER_GET_OPERATION')

    // (SecureClass,'utilities', 'object', utilityPropertyOptionMap)
    static addImmutableProperty(classObj, propName, prop, options = {}) {

        //options.lock_nested_properties = options.lock_nested_properties || []
        const optionMap = { reflective: true, allowPollution: false }

        optionMap.reflective = options.reflective !== undefined && (typeof options.reflective === 'boolean') ?
            options.reflective : optionMap.reflective
        optionMap.allowPollution = options.allowPollution !== undefined && (typeof options.allowPollution === 'boolean') ?
            options.allowPollution : optionMap.allowPollution

        let wrappedProp;

        if (options.operation_set && Array.isArray(options.operation_set) )
            optionMap.operation_set = options.operation_set


        if ( this.propertyRegistry.has(classObj) ){

            if ( !this.propertyRegistry.get(classObj).has(propName) ) {
                // classObj, propName, operationSet = ['get','set'], reflective = true
                wrappedProp = this.registerProperty(classObj, propName, optionMap )
            }

        } else {
            // register
            wrappedProp = this.registerProperty(classObj, propName, optionMap )
        }

        const propConfig = this.propertyRegistry.get(classObj).get(propName);

        if (propConfig.isImmutable) {
            console.warn(`Property '${propName}' is already immutable. No action needed.`);
            return;
        }

        // Assign the real property body (securely mapped)

        //let attachmentBase = classObj;

        if ( prop === undefined ){
            // search for property within base
            // for more explicit mapping of a base class to the some property use 'path' option

            if ( options.path ){
                if (typeof options.path !== 'string') {
                    console.warn(`Improper argument type for option "path". Unable to add property ${propName} of class ${classObj.name}`);
                    return;
                }
                const pathStr = options.path
                const path = pathStr.split('.')
                let base = classObj
                path.forEach( n => {
                    if ( base[ n ] !== undefined ) {
                        //if ( n !== propName ) attachmentBase = base
                        base = base[n]
                    }
                } )
                propConfig.data = base
            } else propConfig.data = classObj[propName]

        } else propConfig.data = prop

        // Mark property as fully registered
        propConfig.isRegistered = true;
        propConfig.isImmutable = true;
        propConfig.propertyType = typeof propConfig.data

        if ( propConfig.allowPollution && (propConfig.propertyType !== 'object') ) {
            propConfig.isRegistered = false
            console.log(`PropertyFailedRegistration: (${classObj.name},${propName}) non-object type property unable to be polluted`)
            return
        }

        // Lock property metadata inside the Watcher

        const propID = options.path ? options.path : propName

        const lockValueMap = {}

        if (!optionMap.reflective) {
            lockValueMap[propID] = wrappedProp
            //delete attachmentBase[ propName ]
            //attachmentBase[ propName ] = ( p = Watcher.constants.GET_OPERATION_SYM ) => wrappedProp( p )
        } else lockValueMap[propID] = propConfig.data


        let lockedProperties = []
        if(options.lock_nested_properties && Array.isArray( options.lock_nested_properties )) lockedProperties = lockedProperties.concat(options.lock_nested_properties)
        lockedProperties.push(propID)
        this.lockClass(classObj, { includeStaticProperties: lockedProperties, valueMap : lockValueMap });

        console.log(`✅ Property '${propName}' is now immutable within '${classObj.name}'.`);
    };

    static addImmutableFunction = function (classObj, fName, fBody, fMapper, registryKey = 'utilities', options = {}) {

        options.lock_nested_properties = options.lock_nested_properties || []

        if (!this.functionRegistry.has(classObj) || !this.functionRegistry.get(classObj).has(fName)) {
            throw new Error(`Function '${fName}' must be registered before it can be made immutable.`);
        }

        const fnData = this.functionRegistry.get(classObj).get(fName);

        if (fnData.isRegistered) {
            console.warn(`Function '${fName}' is already immutable. No action needed.`);
            return;
        }

        // Assign the real function body (securely mapped)
        fnData.handler = (...parameters) => fMapper(classObj, fBody, parameters);

        // Mark function as fully registered
        fnData.isRegistered = true;

        // Lock function metadata inside the Watcher

        let lockedProperties = []
        if(options.lock_nested_properties && Array.isArray( options.lock_nested_properties )) lockedProperties = lockedProperties.concat(options.lock_nested_properties)
        lockedProperties.push(`${registryKey}.${fName}`)
        this.lockClass(classObj, { includeStaticProperties: lockedProperties, valueMap : { [`${registryKey}.${fName}`] : fnData.handler } });

        console.log(`✅ Function '${fName}' is now immutable within '${classObj.name}'.`);
    };

    static lockClass(classObj, options = {}) {

        const valueMap = options.valueMap || {}
        const lock_protocol_properties = {}

        const FUNC_REPL = "__Fx"

        const lock_protocols = {
            // prop-type-id : lock-function (base, propValue, prop, options)
            default : (b, pVal, p, options) => {
                Object.defineProperty(b, p, {
                    configurable: false,
                    writable: false,
                    value: pVal
                });
            },
            [FUNC_REPL] : (b, pVal ,p, options) => {
                console.log('function lock protocol')

                const default_property_protocol = {
                    call: { value: undefined, writable: false, configurable: false },
                    apply: { value: undefined, writable: false, configurable: false },
                    bind: { value: undefined, writable: false, configurable: false },
                    toString: { value: () => '[Protected Function]', writable: false, configurable: false }
                }

                // options assignment
                // protocol override map ( property : propertyValue )

                if ( options.protocolOverrideMap ){

                    Object.keys( options.protocolOverrideMap )
                        .forEach( currentP => {
                            if (default_property_protocol[currentP]) {
                                const overrideValue = options.protocolOverrideMap[currentP];

                                if (currentP === 'toString' && typeof overrideValue === 'object') {
                                    // Special case: toString function for black-boxing or URL referencing
                                    if (overrideValue.type === 'url') {
                                        default_property_protocol.toString.value = () => `[Function Documentation](${overrideValue.link})`;
                                    } else if (overrideValue.type === 'blackbox') {
                                        default_property_protocol.toString.value = () => '[Black-Boxed Function]';
                                    }
                                } else {
                                    default_property_protocol[currentP].value = overrideValue;
                                }
                            }
                        } )

                }

                Object.defineProperties( pVal, {
                    call: default_property_protocol.call,
                    apply: default_property_protocol.apply,
                    bind: default_property_protocol.bind,
                    toString: default_property_protocol.toString
                })

                Object.defineProperty(b, p, {
                    configurable: false,
                    writable: false,
                    value: pVal
                });

            }
        }

        const propertiesToLock = options.includeStaticProperties || Reflect.ownKeys(classObj); // Includes symbols
        propertiesToLock.sort( (a,b) => {
            let res = b.split('.').length - a.split('.').length
            res = res > 0 ? 1 : ( res === 0 ? res : -1 ) ;
            //res = res * -1
            return res
        } )

        console.log('Property list sorted and finalized: ', propertiesToLock)

        propertiesToLock.forEach(prop => {

            console.log('Attempting to lock property path ', prop)
            if (this.lockedProperties.has(prop) || this.lockedSymbols.has(prop)) {
                console.warn(`⚠️ Suspicious activity detected: Property/Symbol ${prop.toString()} attempted to be re-locked!`);
                return;
            }

            let propType
            const path = prop.split('.')
            let base = classObj
            let ptr;
            let ptrObj = classObj;
            if (path.length > 1){

                for ( let ptrIdx = 0; ptrIdx < path.length ;ptrIdx++ ){

                    const currentProp = path[ ptrIdx ]
                    ptrObj = ptrObj[currentProp]
                    ptr = currentProp
                    if (ptrIdx > 0) {
                        const priorNode = path[ptrIdx - 1]
                        base = base[ priorNode ]
                        console.log('Base updated to ', base)
                    }
                }

            } else {
                ptr = path[0]
                ptrObj = classObj[ptr]
            }

            ptrObj = valueMap[ prop ] || ptrObj
            propType = typeof ptrObj
            if (propType === 'function') propType = FUNC_REPL
            if ( lock_protocols[ propType ] ){
                lock_protocols[ propType ]( base, ptrObj, ptr, lock_protocol_properties )
            } else lock_protocols.default( base, ptrObj, ptr, {} )


            if (typeof prop === 'symbol') {
                this.lockedSymbols.add(prop);
            } else {
                this.lockedProperties.set(prop, true);
            }
        });

        //Object.freeze(classObj);
    }

    static registerFunction(classObj, fName, parameterCount) {
        const functionKey = Symbol(`watcher_${classObj.name}.${fName}`);

        if (!this.functionRegistry.has(classObj)) {
            this.functionRegistry.set(classObj, new Map());
        }

        this.functionRegistry.get(classObj).set(fName, {
            functionKey,
            parameterCount,
            isRegistered: false,
            handler: null
        });

        const wrappedFunction = (...params) => {

            const fnConfig = this.functionRegistry.get(classObj)

            if (!fnConfig) {
                throw new Error(`Unauthorized access: Function '${fName}' has not been registered adequately.`);
            }

            const fnData = fnConfig.get(fName);

            if (!fnData || !fnData.isRegistered) {
                throw new Error(`Unauthorized access: Function '${fName}' has not been finalized.`);
            }
            if (!Array.isArray(params)) {
                throw new TypeError(`Expected an array but received ${typeof params}`);
            }

            // Handle mapping

            return fnData.handler(params); // ✅ Pass as an array
        };

        Object.freeze(wrappedFunction);
        return wrappedFunction;
    }

    static registerProperty(classObj, propName, options = { operationSet : ['get','set'], reflective : true, allowPollution: false } ) {

        const operation_set =
            options.operation_set && Array.isArray(options.operation_set) ?
                options.operation_set : ['get','set'] ;
        const reflective = (options.reflective !== undefined) && typeof options.reflective === 'boolean' ?
            options.reflective : true
        const allowPollution = (options.allowPollution !== undefined) && typeof options.allowPollution === 'boolean' ?
            options.allowPollution : true


        const propertyKey = Symbol(`watcher_${classObj.name}.${propName}`);

        if (!this.propertyRegistry.has(classObj)) {
            this.propertyRegistry.set(classObj, new Map());
        }

        this.propertyRegistry.get(classObj).set(propName, {
            propertyKey,
            allowPollution: allowPollution,
            pollutionEntries: [],
            pollutionCache: undefined,
            isPollutionCacheValid: false,
            isRegistered: true,
            isImmutable: false,
            immutableKeys: [],
            propertyType: undefined,
            data: null
        });

        if (allowPollution) {
            console.info(`Property ${propName} for class ${classObj.name} is pollutable`)
        }

        if (reflective) { return }
        // reflective properties are those that are self evident
        // For example OBJ.A
        // as opposed to "Watcher-reflected" properties that must be called rather than fetched
        // For example OBJ.A() or OBJ.A('newValue')

        const wrappedFunction = (newValue=Watcher.GET_OPERATION_SYM) => {

            const classConfig = this.propertyRegistry.get(classObj)

            if (!classConfig) {
                throw new Error(`Unauthorized access: Function '${propName}' has not been registered adequately.`);
            }

            const propConfig = classConfig.get(propName);

            if (!propConfig || !propConfig.isRegistered) {
                throw new Error(`Unauthorized access: Property '${propName}' has not been finalized.`);
            }

            const TopLevelKeyInsertion = (a, b, memo={}, index=0) => {

                const topLevelKeys = Object.keys( a )

                for ( let keyIdx = 0; keyIdx < topLevelKeys.length; keyIdx++ ){

                    const k = topLevelKeys[keyIdx]

                    b[ k ] = a[ k ]

                    if (!memo[k]){
                        memo[k] = []
                    }

                    memo[k].push(index)
                }

            }

            let operation;

            if (newValue === Watcher.GET_OPERATION_SYM) operation = 'get'
            else operation = 'set'

            if (operation === 'set'){
                if (propConfig.allowPollution){
                    propConfig.isPollutionCacheValid = false
                    propConfig.pollutionEntries.push(newValue)

                } else if ( propConfig.isImmutable ) return undefined
                else propConfig.data = newValue
            } else {
                if (!propConfig.allowPollution) return propConfig.data

                const visitedMap = {} // Index : [ KEYS ]
                let total_object = {}
                let pollutionObj = {}

                // Use pollutions entry to rebuild object or pollution cache

                if (!propConfig.isPollutionCacheValid){


                    // Build polluted subset using top level keys

                    for ( let eIdx = 0; eIdx < propConfig.pollutionEntries.length; eIdx++ ){
                        const entryObj = propConfig.pollutionEntries[ eIdx ]
                        TopLevelKeyInsertion(entryObj, pollutionObj, visitedMap, eIdx)
                        TopLevelKeyInsertion(entryObj, total_object)

                    }

                    propConfig.isPollutionCacheValid = true

                } else pollutionObj = propConfig.pollutionCache

                // Merge pollution and base

                TopLevelKeyInsertion(propConfig.data, total_object )

                console.log('Memo map ', visitedMap)

                const objKeys = Object.keys(visitedMap)

                if ( objKeys.length > 0 ){
                    for( let kIdx = 0; kIdx < objKeys.length; kIdx++ ){

                        const k = objKeys[ kIdx ]
                        const occurenceArr = visitedMap[k]
                        if ( occurenceArr.length > 1 ){

                            //console.log('Pruning pollution entries of key ', k)
                            for( let oIdx = 0; oIdx < occurenceArr.length; oIdx++ ){
                                const occurenceIdx = occurenceArr[ oIdx ]
                                const staleKeyObj = propConfig.pollutionEntries[ occurenceIdx ][ k ]

                                if (typeof staleKeyObj === 'object'){

                                    // walk object
                                    if (oIdx === occurenceArr.length - 1){

                                        const staleObjKeyPathMap = {}


                                        console.log('Halt')
                                        // Walk-backwards
                                        for ( let ee = oIdx - 1; ee < 0;  ee--){
                                            const earlierEntry = propConfig.pollutionEntries[ ee ]

                                        }

                                    } else console.log('Walking object for a sec')

                                } else delete propConfig.pollutionEntries[ occurenceIdx ][ k ]
                            }
                        }

                    }

                    console.log('Optimized pollution entries: ', propConfig.pollutionEntries)
                }
                return total_object
            }



            // Handle mapping

            //return fnData.handler(params); // ✅ Pass as an array
        };


        //Object.freeze(wrappedFunction);

        return wrappedFunction;
    }


}

module.exports = {
    Watcher
}