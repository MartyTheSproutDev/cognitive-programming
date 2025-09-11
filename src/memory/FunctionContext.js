

class FunctionContext {

    constructor(details) {

        const {id, parameters, intent, intention } = details
        const { intentions=intent||intention } = details

        let { index_keys = {} } = details

        this.registry = new Map()
        this.registryCache = new Map()
        this.registryID = createID(12, 'C00', 'function-context')
        this.schema = { parameters, intent, intention }
        this.tracer_index_keys = {}

        this.__registryActionMap = {
            define: 'define',
            useparameter: 'useparameter',
            add: 'add',
            use : 'use',
            disengage: 'disengage',
            yield: 'yield',
            complete: 'complete',
            resolve: 'resolve',
            cache: 'cache',
            recover: 'recover',
            intent : 'intent',
            extend : 'extend'
        }

        const unintendedActionErrorMessage = `Failure to engage context object will result in fatal error`

        Object.keys(this.__registryActionMap).forEach(a => {

            const unintendedActionErrorMessage = `Failure to engage context object will result in fatal error. 
            Contextual Action ${a} unsuccessful.`

            this[a] = (...args) => {
                console.log(unintendedActionErrorMessage)

                if (a === 'define') {
                    return {'cacheAvailable': false}
                }
            }
        })
        // Low level contextual metadata

        const errors = {
            misconfiguredProperty: (p) => `Misconfigured function context tracer(${this.id || this.registryID}). Review property ${p}`
        }

        if (typeof parameters === 'object') {
            this.parameterSet = Array.isArray(parameters) ? parameters : Object.keys(parameters)
            this.record_parameter_limit = this.parameterSet.length
        } else throw new Error( errors.misconfiguredProperty('parameters') )

        if (typeof intentions === 'object') {
            this.intentionSet = Array.isArray(intentions) ? intentions : Object.keys(intentions)
            //this.record_parameter_limit = this.parameterSet.length
        } else if(intentions !== undefined) throw new Error( errors.misconfiguredProperty('intentions') )

        if (typeof index_keys === 'object') {
            if( Array.isArray(index_keys) ) {
                index_keys = { parameters : index_keys } // parameter-signature default indexing
            }
            this.tracer_index_keys.parameters = index_keys.parameters


            //this.record_parameter_limit = this.parameterSet.length
        } else if(index_keys !== undefined) throw new Error( errors.misconfiguredProperty('index_keys') )


        this.intentionSet = this.intentionSet || []

        this.intentionSet.length ? `and intention scope ${this.intentionSet}` : ''

        let tracerStr =
            `Tracer ${ this.id || this.registryID } defined for parameters(${this.parameterSet})`
        tracerStr += this.intentionSet.length ? `and intention scope ${this.intentionSet}` : ''
        //console.log('----------------------------' )
        console.log(tracerStr)
        //console.log('----------------------------' )
    }

    engage(engagementSchema = {}){

        engagementSchema.parameters = engagementSchema.parameters || {}
        engagementSchema.intent = engagementSchema.intent
            || engagementSchema.intention
            || engagementSchema.intentions
        if ( !Array.isArray( engagementSchema.intent ) ) engagementSchema.intent = [ engagementSchema.intent ]
        engagementSchema.intent=engagementSchema.intent.filter(Boolean)

        console.log(`Context tracer ${this.id || this.registryID} engage with intention ${ engagementSchema.intent }`)

        const recordID = createID(12, 'F00', `function-registry-${ this.registryID }`)

        const contextRecord = {
            parameters : {},
            nodes : {},
            childContext:{},
            cacheKey : undefined,
            returnValue : undefined
        }

        const cognitiveState = {
            current : { disengaged : false, resolved : false, gleaning: true },
            cacheKey : undefined,
            cacheAvailable: false
        }

        const registryActions = {
            addInsight : {
                parameters: [ 'type', 'label', 'directive' ],
                subjects : ['cache'],
                condition: function (params, subjects) {
                    if ( subjects.enforceExecutionContract && subjects.executionContract ){
                        console.log(`Execution contract enforced`)
                    } else if (subjects.executionContract) {
                        console.log(`Execution contract ignored for engagement record ${subjects.recordID}`)
                    }

                    return true; // Always actions
                },
                body: function (params, subjects) {

                    console.log('Adding contextual insight')

                }
            }
            ,
            extend : {
                parameters: ['schema','engagementContract'],
                subjects: ['enforceExecutionContract', 'executionContract', 'record' ],
                condition: function (params, subjects) {
                    if ( subjects.enforceExecutionContract && subjects.executionContract ){
                        console.log(`Execution contract enforced`)
                    } else if (subjects.executionContract) {
                        console.log(`Execution contract ignored for engagement record ${subjects.recordID}`)
                    }

                    return true; // Always actions
                },
                body: function (params, subjects) {
                    const {
                        schema=subjects.proxyUtility.get('contextSchema'),
                        engagementContract={} } = params

                    const record = subjects.proxyUtility.get('record')
                    params.id = `${ params.id || createID(9,'0') }_${ createID(12,'0') }`
                    const childContext = new FunctionContext(schema)
                    record.childContext[ params.id ] = childContext

                    return childContext.engage( engagementContract )
                    //subject.push({ action: params.action, details: params.details, timestamp: Date.now() });
                }
            }
            ,
            define : {
                parameters: ['parameters'],
                subjects: ['enforceExecutionContract', 'executionContract', 'record' ],
                condition: function (params, subjects) {
                    if ( subjects.enforceExecutionContract && subjects.executionContract ){
                        console.log(`Execution contract enforced`)
                    } else if (subjects.executionContract) {
                        console.log(`Execution contract ignored for engagement record ${subjects.recordID}`)
                    }

                    return true; // Always actions
                },
                body: function (params, subjects) {

                    const definitionManifest = {
                        cacheAvailable : false
                    }

                    const { parameters } = params
                    Object.keys(parameters)
                        .forEach( pN => { subjects.proxyUtility.run('useparameter', { value : parameters[pN], id : pN } ) } )

                    const record = subjects.proxyUtility.get('record')
                    definitionManifest.cacheAvailable = cognitiveState.cacheAvailable

                    return definitionManifest
                    //subject.push({ action: params.action, details: params.details, timestamp: Date.now() });
                }
            }
            ,
            useparameter : {
                parameters: ['id', 'value'],
                subjects: ['enforceExecutionContract', 'executionContract', 'record' ],
                condition: function (params, subjects) {
                    if ( subjects.enforceExecutionContract && subjects.executionContract ){
                        console.log(`Execution contract enforced`)
                    } else if (subjects.executionContract) {
                        console.log(`Execution contract ignored for engagement record ${subjects.recordID}`)
                    }

                    return true; // Always actions
                },
                body: function (params, subjects) {

                    const { id, value } = params
                    const record = subjects.proxyUtility.get('record')
                    const record_parameter_limit = subjects.proxyUtility.get('record_parameter_limit')
                    record.parameters[ id ] = value
                    if ( Object.keys(record.parameters).length >= record_parameter_limit){

                        // auto-cache and or recovery
                        console.log('Necessary context parameters supplied. Generating contextual param-key.')
                        cognitiveState.cacheKey = KPMath.generateKeyPath(record.parameters)
                    }


                    //subject.push({ action: params.action, details: params.details, timestamp: Date.now() });
                }
            }
            ,
            add : {
                parameters: ['id', 'value'],
                subjects: ['enforceExecutionContract', 'executionContract', 'record' ],
                condition: function (params, subjects) {
                    if ( subjects.enforceExecutionContract && subjects.executionContract ){
                        console.log(`Execution contract enforced`)
                    } else if (subjects.executionContract) {
                        console.log(`Execution contract ignored for engagement record ${subjects.recordID}`)
                    }

                    return true; // Always actions
                },
                body: function (params, subjects) {

                    const { id, value } = params
                    const record = subjects.proxyUtility.get('record')
                    record.nodes[ id ] = value
                    //subject.push({ action: params.action, details: params.details, timestamp: Date.now() });
                }
            }
            ,
            use : {
                parameters: ['id'],
                subjects: ['enforceExecutionContract', 'executionContract','engagementParameters', 'engagementIntent' ],
                condition: function (params, subjects) {
                    if ( subjects.enforceExecutionContract && subjects.executionContract ){
                        console.log(`Execution contract enforced`)
                    } else if (subjects.executionContract) {
                        console.log(`Execution contract ignored for engagement record ${subjects.recordID}`)
                    }

                    return true; // Always actions
                },
                body: function (params, subjects) {

                    const { id } = params
                    const eP = subjects.proxyUtility.get('engagementParameters')
                    return eP[id]
                    //subject.push({ action: params.action, details: params.details, timestamp: Date.now() });
                }
            }
            ,
            disengage : {
                parameters: ['cache', 'resolve'],
                subjects: ['enforceExecutionContract', 'executionContract'],
                condition: function (params, subjects) {
                    if ( subjects.enforceExecutionContract && subjects.executionContract ){
                        console.log(`Execution contract enforced`)
                        return false
                    } else if (subjects.executionContract) {
                        console.log(`Execution contract ignored for engagement record ${subjects.recordID}`)
                    }

                    return true; // Always actions
                },
                body: function (params, subjects) {
                    const r = subjects.proxyUtility.get('registry')
                    const record = subjects.proxyUtility.get('record')
                    const record_id = subjects.proxyUtility.get('recordID')
                    const { cache } = params
                    const { resolve } = params
                    if ( cache ) subjects.proxyUtility.run('cache', { value : cache })
                    if ( resolve ) subjects.proxyUtility.run('resolve', { value : resolve  })
                    r.set( record_id , record )
                    console.log(`CONTEXT DISENGAGED\nRECORD ID ${record_id}`)
                    console.log(`RECORD PARAMETERS`, record.parameters)
                    console.log(`RECORD NODES `, record.nodes)
                    console.log('-----------------------------------------------------')
                }
            }
            ,
            yield: {
                parameters: ['value'],
                subjects: ['record'],
                condition: function (params, subjects) {
                    if ( subjects.enforceExecutionContract && subjects.executionContract ){
                        console.log(`Execution contract enforced`)
                        return false
                    } else if (subjects.executionContract) {
                        console.log(`Execution contract ignored for engagement record ${subjects.recordID}`)
                    }

                    return true; // Always actions
                }
                ,
                body: function (params, subjects) {
                    const r = subjects.proxyUtility.get('registry')
                    const record = subjects.proxyUtility.get('record')
                    //const record_id = subjects.proxyUtility.get('recordID')
                    record.returnValue = value;
                    console.log(`Yielded value:`, value);
                    return value;
                }
            }
            ,
            complete: {
                parameters: [],
                subjects: ['record'],
                condition: function (params, subjects) {
                    if ( subjects.enforceExecutionContract && subjects.executionContract ){
                        console.log(`Execution contract enforced`)
                        return false
                    } else if (subjects.executionContract) {
                        console.log(`Execution contract ignored for engagement record ${subjects.recordID}`)
                    }

                    return true; // Always actions
                },
                body: function (params, subjects) {
                    const cache = subjects.proxyUtility.get('cache')
                    const cK = cognitiveState.cacheKey
                    const cacheExist = cognitiveState.cacheAvailable ? true : cache.has( cK )
                    if ( cacheExist ){
                        cognitiveState.cacheAvailable = true
                    }
                    return cacheExist
                }
            }
            ,
            resolve: {
                parameters: [],
                subjects: ['value'],
                condition: function (params, subjects) {
                    if ( subjects.enforceExecutionContract && subjects.executionContract ){
                        console.log(`Execution contract enforced`)
                        return false
                    } else if (subjects.executionContract) {
                        console.log(`Execution contract ignored for engagement record ${subjects.recordID}`)
                    }

                    return true; // Always actions
                },
                body: function (params, subjects) {
                    //const r = subjects.proxyUtility.get('registry')
                    let payload;
                    if (cognitiveState.cacheAvailable){
                        const cache = subjects.proxyUtility.get('cache')
                        payload = cache.get( cognitiveState.cacheKey ).value
                    } else {
                        const record = subjects.proxyUtility.get('record')
                        record.returnValue = params.value
                        payload = record.returnValue;
                    }

                    if (!cognitiveState.current.disengaged) subjects.proxyUtility.run('disengage', {})

                    return payload

                }
            }
            ,
            cache: {
                parameters: ['value'],
                subjects: ['record', 'registry'],
                condition: function (params, subjects) {
                    if ( subjects.enforceExecutionContract && subjects.executionContract ){
                        console.log(`Execution contract enforced`)
                        return false
                    } else if (subjects.executionContract) {
                        console.log(`Execution contract ignored for engagement record ${subjects.recordID}`)
                    }

                    return true; // Always actions
                },
                body: function (params, subjects) {
                    //const registry = subjects.proxyUtility.get('registry')
                    const cache = subjects.proxyUtility.get('cache')
                    const record = subjects.proxyUtility.get('record')
                    const { value } = params
                    //const record_id = subjects.proxyUtility.get('recordID')
                    //const paramKey = cognitiveState.cacheKey || KPMath.generateKeyPath(record.parameters);
                    // Cache key = ge
                    const paramKey = cognitiveState.cacheKey || KPMath.generateSemanticHash(record.parameters);
                    record.cacheKey = paramKey;
                    // Cache object
                    const cacheObj = {
                        value: value || record.returnValue,
                        context: record.nodes
                    }
                    //cache.set(paramKey, record.returnValue);
                    cache.set( paramKey, cacheObj )
                    console.log('CACHE -----------------------------------------------')
                    console.log(cacheObj)
                    console.log(`Cache object generated for parameter key ${paramKey}`);
                }
            }
            ,
            recover: {
                parameters: [],
                subjects: ['record', 'registry'],
                condition: function (params, subjects) {
                    if ( subjects.enforceExecutionContract && subjects.executionContract ){
                        console.log(`Execution contract enforced`)
                        return false
                    } else if (subjects.executionContract) {
                        console.log(`Execution contract ignored for engagement record ${subjects.recordID}`)
                    }

                    return true; // Always actions
                },
                body: function (params, subjects) {
                    const r = subjects.proxyUtility.get('cache')
                    const record = subjects.proxyUtility.get('record')
                    //const record_id = subjects.proxyUtility.get('recordID')
                    const paramKey = KPMath.generateKeyPath(record.parameters);
                    const cached = r.get(paramKey);
                    if (cached !== undefined) {
                        console.log(`Recovered cached result for ${paramKey}`);
                        return cached.value;
                    }
                    return undefined;
                }
            }
            ,
            intent : {
                parameters: [],
                subjects: ['enforceExecutionContract', 'executionContract', 'engagementIntent' ],
                condition: function (params, subjects) {
                    if ( subjects.enforceExecutionContract && subjects.executionContract ){
                        console.log(`Execution contract enforced`)
                    } else if (subjects.executionContract) {
                        console.log(`Execution contract ignored for engagement record ${subjects.recordID}`)
                    }

                    return true; // Always actions
                },
                body: function (params, subjects) {

                    const { id } = params
                    const eI = subjects.proxyUtility.get('engagementIntent')
                    if (eI.length) console.log('Intent: ', eI)
                    return eI
                    //subject.push({ action: params.action, details: params.details, timestamp: Date.now() });
                }
            }
        }

        const proxySubjects = {
            registry : this.registry,
            cache: this.registryCache,
            enforceExecutionContract: true, // default execution contract enforcement
            executionContract : undefined,

            // Instance specific
            recordID : recordID,
            record : contextRecord,
            record_parameter_limit: this.record_parameter_limit,

            contextSchema: this.schema,
            engagementParameters: engagementSchema.parameters,
            engagementIntent: engagementSchema.intent
        }

        const registryProxy = new ActionProxy({ actions: registryActions, subjects: proxySubjects })

        console.log(`Contextual engagement initialized for function id ${ this.registryID }`)

        return registryProxy.createInterface()

    }

    print(){

        console.log('----------------------------' )
        this.registry.forEach( record => {

            console.log('Record: ', record )

        } )
        console.log('----------------------------' )

    }

    trace(indexKeys = {}){

        const traceResults = []
        const indexKeytype = typeof indexKeys
        const INDEX_MAP = {
            parameters: undefined
        }

        if (indexKeytype === 'string'){
            INDEX_MAP.parameters = indexKeys
        } if (indexKeytype === 'object'){
            const { parameters } = indexKeys
            INDEX_MAP.parameters = parameters
        }

        console.log('----------------------------' )

        const RECORD_VALIDATOR = (r) => {
            //console.log('KEY-VALIDATOR INDEX KEY ', INDEX_MAP)

            const validationKeychain = []
            let valid = true;

            if (INDEX_MAP.parameters){

                let indexKeys;
                if(this.tracer_index_keys.parameters){
                    indexKeys = this.tracer_index_keys.parameters
                }

                if (indexKeys){
                    indexKeys.forEach( indexKey => {
                        if (!valid) return
                        const inp_obj_ent = INDEX_MAP.parameters[indexKey] || INDEX_MAP.parameters;
                        const rec_obj_ent = r.parameters.parameters[indexKey];
                        if ( inp_obj_ent !== rec_obj_ent ) {
                            valid = false
                            console.log(`Record parameter entry ${ typeof rec_obj_ent === 'object' ? JSON.stringify(rec_obj_ent) : rec_obj_ent } is NOT ${typeof inp_obj_ent === 'object' ? JSON.stringify(inp_obj_ent) : inp_obj_ent}`)
                        }
                    } )
                }

                if (valid) validationKeychain.push( 'parameter' )
            }


            if ( validationKeychain.length === 0 ) valid = false
            return valid
        }

        this.registry.forEach( record => {
            //console.log('Record: ', record )
            if ( RECORD_VALIDATOR(record) ){
                //console.log('VALID TRACE RECORD: ', record)

                const resultEntry =
                    {   context: undefined,
                        value: undefined,
                        rationale: record.rationale }

                if ( record.cacheKey ) {
                    resultEntry.value = this.registryCache.get(record.cacheKey).value
                    resultEntry.context = this.registryCache.get(record.cacheKey).context
                } else {
                    resultEntry.value = record.returnValue
                    resultEntry.context = record.nodes
                }


                traceResults.push( resultEntry )
            } else {
                console.log('INVALID TRACE--RECURSIVE TRACING ENABLED')
                //Object.keys(record.childContext).forEach( ccR => {
                //    traceResults.push( ...ccR.trace(INDEX_MAP) )
                //})
            }

        } )
        console.log('----------------------------' )
        return traceResults
    }

    createContext(fnName){

        const context = {
            keys : [],
            nodes:{},
            operations:[],
            statistics: [],
            anomalies: []
        }

        FunctionContext.registry.set(fnName, context)

        return context
    }

    getContext(fnName){
        return FunctionContext.registry.get(fnName)
    }

}
