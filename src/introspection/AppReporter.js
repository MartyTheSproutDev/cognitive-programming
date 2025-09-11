import { createID } from './utilities-idUtils';
import { validateSchema } from "./utilities-classUtils";
import {deobfuscate} from "./utilities-objectUtils";

/**

 AppReporter and Report Schema

 The Report schema details the form of the information to be reported
 and the directives to follow using various attributes such as the type,levels,
 severity range and many more while the AppReporter outputs and
 manages the reports.

 Report SCHEMA
 - TYPE -> The label used to identify the type of report. This usually maps to the context
 of said report
 - LEVELS/ LEVEL -> Describes the levels this report should come in the form of. Recall
 the AppReporter uses this to discern when to output the report.
    INFO -> mode specific output that default to OUTPUT
    DEBUG -> mode specific output that defaults to SILENCE
    WARNING -> mode specific output that defaults to SILENCE yet is severity dependent
    ERROR -> OUTPUTS regardless of mode severity

 - SEVERITIES/ SEVERITY -> (Optional) Describes the different severity natures of said log. It is possible
 that a specific report type will default to a given severity at all times
    MINOR -> Doesnt change output directive
    MAJOR -> Forces output
    CRITICAL -> Forces output and if console is outputDriver uses console.error
    FATAL -> Forces output, console.error, AND triggers event
 - PARAMETERS -> Describes the parameters to expect within the metadata object and allows
 said parameters to be mapped to the output mask
 OUTPUT_MASK -> Describes how the output should display
 SCOPE -> (Optional) Describes the scope or higher context in which a report is made from
 PROTOCOLS -> (Optional) Describes a protocol to follow for specific report
 CACHABLE: -> (Optional) defaults to true as this enables queryable reports
 Example:

 Report Schema

 Permission : {
    level : [ 'debug' , 'error' ],
    type: 'permission',
    parameters : ['parentScope', 'scope'],
    parser: AppReporter.parameters.parsers.error, <----- default for error level reports
    protocols : {
 	MALFORMED_SCOPE_KEY_PARENT : { 
 	    type: MALFORMED_SCOPE_KEY, <-- This will resolve to camel case suffix with 'Error'
 	and excluding the underscores for all errors during output
 		level: 'error',
 		severity: 'major',
 		code: 'E200001',
 		outputMask : 'INVALID PARENT SCOPE __{parentScope}__'
 	    },
 	    MALFORMED_SCOPE_KEY_CHILD: { 
 	    type: MALFORMED_SCOPE_KEY, <-- This will resolve to camel case suffix with 'Error'
 	and excluding the underscores for all errors during output
 		level: 'error',
 		severity: 'major',
 		code: 'E200002',
 		outputMask : 'INVALID SCOPE __{scope}__'
 	    }
    }
 }


 class permission {

    constructor (details) {

        const { loaderLogger } = details 

        // Instantiate local logger which will inherit configurations of parentLogger
        // configurations like output_mode and output_driver (defaults to console)
        // these can be overridden if require thus enabling an isolated
        // debug session if needed. This will be the mechanism by which 
        // propagation will occur. With the top level logger having special
        // configurations to trigger apploader events in response to different 
        // severity reports and other metrics.   
        this.__logger = AppReporter(permissionReportSchema, { 
            id: 'permissionLogs' , parentReporter : loaderLogger }
        )
        
        // A way to fetch all protocol codes 
        // which maps to PROTOCOL_ID : CODE
        this.errorCodes = this.__logger.getCodes()

    }

    createScopeKey(details) {

        const { scope, parentScope } = details;

        try {
        
        } catch (error){
        
            this.__logger.report( 
                {   metadata : {
                    scope: scope,
                    parentScope: parentScope,
                    [ AppReporter.parameters.parserSubject] : error
                    }
                    usingCode: this.errorCodes.MALFORMED_SCOPE_KEY_PARENT 
                } 
            )
        
        }
    }

 }

 The rationale is that this makes each component of the AppLoader responsible
 for implementing it's own error protocol while propagating them to the loader
 or "main loop". Main loop is in quotation because the AppLoader is actually
 an event driven framework. In accord with the event driven architecture each AppReporter
 will have event capabilities with only the top level reporters being configure.

 Fair to mention, the report severity and level will effect the output. For example,
 errors should automatically output as the following format

 reportTypeError: reportOutputMask
 stackTrace*
 timestamp*

 Or

 reportProtocolTypeError: reportProtocolOutputMask
 stackTrace*
 timestamp*

 * If error object is passed to metadata else a message saying error object is missing


 EXAMPLE SCHEMA:

 const exampleSchema = {
    type: 'defaultType',
    levels: [AppReporter.parameters.LEVEL.INFO, AppReporter.parameters.LEVEL.ERROR],
    severities: [AppReporter.parameters.SEVERITY.MINOR, AppReporter.parameters.SEVERITY.CRITICAL],
    protocols: {
        'DEFAULT_PROTOCOL': {
            level: AppReporter.parameters.LEVEL.INFO,
            severity: AppReporter.parameters.SEVERITY.MINOR,
            code: 'P0001',
            outputMask: 'Info: {message}'
        }
    }
};

 PROCESS FLOW DIAGRAM

 +---------------------------------------------------------+
 |                         AppReporter                     |
 |                      report(reportId, details)           |
 +---------------------------------------------------------+
 |
 v
 +-------------------------+
 |  Validate Report ID     |
 |  (reportId exists in    |
 |   schemas or protocols) |
 +-------------------------+
 |
 +-----------------|--------------------+
 |                 |                    |
 |                 v                    |
 |         +------------------+         |
 |         |  Invalid Report  |         |
 |         |     ID Error     |         |
 |         +------------------+         |
 |                 |                    |
 |                 v                    |
 |        +----------------+            |
 |        |  Exit Function |            |
 |        +----------------+            |
 |                                      |
 v                                      |
 +--------------------------+                   |
 |  Retrieve Report Schema  |<------------------+
 |  and Protocol from       |
 |  Report ID               |
 +--------------------------+
 |
 v
 +----------------------------------+
 |  Merge Report Details with       |
 |  Protocol Defaults               |
 +----------------------------------+
 |
 v
 +----------------------------------+
 |  Check Severity and Level        |
 |  Determine Output Driver         |
 +----------------------------------+
 |
 v
 +-------------------------------------------+
 |  Validate Report Details                  |
 |  (Check required fields, types, etc.)     |
 +-------------------------------------------+
 |
 +--------------------|--------------------+
 |                    |                    |
 |                    v                    |
 |        +------------------------+       |
 |        |  Invalid Report        |       |
 |        |  Details Error         |       |
 |        +------------------------+       |
 |                    |                    |
 |                    v                    |
 |           +------------------+          |
 |           |  Exit Function   |          |
 |           +------------------+          |
 |                                         |
 v                                         |
 +--------------------------------------+           |
 |  Sanitize Input (if required)        |<----------+
 +--------------------------------------+
 |
 v
 +--------------------------------------+
 |  Allocate Output Driver              |
 |  (If not already allocated)          |
 +--------------------------------------+
 |
 v
 +--------------------------------------+
 |  Output Report to Driver             |
 |  (Use outputFunction of driver)      |
 +--------------------------------------+
 |
 v
 +--------------------------------------+
 |  Check If Report Should Be Cached    |
 |  (Based on schema settings)          |
 +--------------------------------------+
 |
 v
 +--------------------------------------+
 |  Cache Report (if applicable)        |
 |  (Store report details for querying) |
 +--------------------------------------+
 |
 v
 +--------------------------------------+
 |  End of report function              |
 +--------------------------------------+


 */

class DriverProfile {

    constructor(details) {

        let {
            id , types, parameters, outputFunction, subject, subjectType, validator,
            allocation_series_type, allocation_process, deallocation_process, sanitizeInput, sanitizeFunction
        } = details;

        this.ID = id;
        this.subject = subject;
        // class or object that will be doing the outputting
        this.subjectType = subjectType;
        // must be of type AppReporter.driver.subjectType.class or object
        this.validator = validator;
        // must equip self validator that returns AppReporter.DRIVER.VALIDATION_STATUS.VALID or denied
        // likely will check instance type. It's very well known that drivers are popular
        // attack vectors
        //this.types = types; // if there are no types and just the subject { __base : }
        this.parameters = parameters; // { driverType : parameterMap{ parameterID : parameterMetaData } }
        // parameterMetadata : default, required, type
        this.outputFunction = outputFunction; // { driverType : functionID }

        this.allocation_series_type = allocation_series_type;
        // must be of type AppReporter.driver.series_type.dynamic or static
        // this indicates wether this driver should be build multiple times
        // or built once and referenced after initial allocation
        // output =>  subject[ outputFunction ]( P1, P2, P3,..., PN )
        this.allocation_process = allocation_process // (details) => returns the subject
        this.deallocation_process = deallocation_process // (details) => returns nothing?

        this.sanitizeInput = sanitizeInput

        this.sanitizeFunction = sanitizeFunction

        // This coupled with a reporter that allows conditional driver selection based
        // on modes should make an useful reporter
    }

}

class reportData {

    constructor(data) {
        this.data = data;
        this.timestamp = new Date().toISOString()
    }

}

class reportSchema {

    constructor( details ) {

        let {
            type,
            level,
            levels,
            severity,
            severities,
            parser,
            scope,
            protocols,
            cachable,
            outputMask,
            driverConfigurations
        } = details;

        this.type = type;
        this.levels = Array.isArray(levels) ? levels : ( typeof level === 'string' ? [level] : [])
        this.severities = Array.isArray(severities) ? severities : ( typeof severity === 'string' ? [severity] : [])
        this.parser = parser;
        this.scope = scope;
        this.protocols = protocols;
        this.isCachable = cachable;
        this.outputMask = outputMask;
        this.reportCode = createID(10, 'RC00', this.__ID_BANK)
        this.driverConfigurations = driverConfigurations

        // Minimum reportable parameters

        // Driver configurations





    }

}

export class AppReporter {
    __ID_BANK = 'app-logger-ids';

    static parameters = {
        LEVEL: {
            INFO: createID(8, 'L00', this.__ID_BANK),
            DEBUG: createID(8, 'L00', this.__ID_BANK),
            WARNING: createID(8, 'L00', this.__ID_BANK),
            ERROR: createID(8, 'L00', this.__ID_BANK),
            CUSTOM: createID(8, 'L00', this.__ID_BANK)
        },
        SEVERITY: {
            MINOR: createID(8, 'L00', this.__ID_BANK),
            MAJOR: createID(8, 'L00', this.__ID_BANK),
            CRITICAL: createID(8, 'L00', this.__ID_BANK),
            FATAL: createID(8, 'L00', this.__ID_BANK)
        },
        PARSER: {
            error: createID(8, 'L00', this.__ID_BANK)
        },
        DRIVER : {
            TYPE : {
                LOCAL_INFO_DRIVER : createID(8, 'L00', this.__ID_BANK),
                LOCAL_DEBUG_DRIVER : createID(8, 'L00', this.__ID_BANK),
                LOCAL_WARNING_DRIVER : createID(8, 'L00', this.__ID_BANK),
                LOCAL_ERROR_DRIVER : createID(8, 'L00', this.__ID_BANK),
                LOCAL_CUSTOM_DRIVER : createID(8, 'L00', this.__ID_BANK),
                LOCAL_ALERT_DRIVER : createID(8, 'L00', this.__ID_BANK),
                REQUEST_DRIVER : createID(8, 'L00', this.__ID_BANK)
            },
            CONFIGURATION : {
                DRIVER : createID(8, 'L00', this.__ID_BANK),
                PARAMETERS : createID(8, 'L00', this.__ID_BANK),
                DRIVER_TYPE : createID(8, 'L00', this.__ID_BANK)
            }
        }
    }


    constructor(schemas, details) {

        let { SILENT_MODE } = details
        SILENT_MODE = SILENT_MODE || false
        SILENT_MODE = typeof SILENT_MODE === 'boolean' ? SILENT_MODE : false
        this.__SILENT_MODE = SILENT_MODE
        // The below forces developers to rebuild page with SILENT_MODE enable
        // for reporter debugging
        Object.freeze(this.__SILENT_MODE)

        // Define static properties

        // Driver profile

        this.__BASE_DRIVER_ALLOCATION_TYPE = 'base'

        AppReporter.DRIVER = AppReporter.DRIVER || {}

        AppReporter.DRIVER = {

            VALIDATION_STATUS : {
                VALID : createID(24,'V00'),
                INVALID : createID(24, 'V00')
            },
            ALLOCATION_SERIES_TYPE : {
                STATIC : createID(8,'ST00'),
                DYNAMIC : createID(8, 'ST00')
            },
            SUBJECT_TYPE : {
                CLASS : createID(8,'ST00'),
                OBJECT : createID(8, 'ST00'),
                HYBRID : createID(8,'ST00')
            }

        }

        // Sanitization functions

        const consoleSanitization = (data) => data.replace(/[<>]/g, '')  // Example regex to remove angle brackets
        const webRequestSanitization = (data) => {
                // Remove any characters that could be interpreted as control characters or malicious input
                return data.replace(/[<>]/g, '').replace(/[^\w\s]/gi, '');
            }


        // ----------------------

        AppReporter.DRIVER.PROFILE_KEYS = AppReporter.DRIVER.PROFILE_KEYS || {

            LOCAL_INFO_DRIVER : 'localInfoDriver',
            LOCAL_DEBUG_DRIVER : 'localLogDriver',
            LOCAL_WARNING_DRIVER : 'localWarningDriver',
            LOCAL_ERROR_DRIVER : 'localErrorDriver',
            LOCAL_CUSTOM_DRIVER : 'customLocalLogDriver',
            REQUEST_DRIVER : 'webRequestDriver',
            LOCAL_ALERT_DRIVER: 'localAlertDriver'

        }

        AppReporter.DRIVER.DRIVER_TYPE_MAPPER = AppReporter.DRIVER.DRIVER_TYPE_MAPPER || {
            [ AppReporter.parameters.DRIVER.TYPE.LOCAL_INFO_DRIVER ] : AppReporter.DRIVER.PROFILE_KEYS.LOCAL_INFO_DRIVER,
            [ AppReporter.parameters.DRIVER.TYPE.LOCAL_DEBUG_DRIVER ]: AppReporter.DRIVER.PROFILE_KEYS.LOCAL_DEBUG_DRIVER,
            [ AppReporter.parameters.DRIVER.TYPE.LOCAL_WARNING_DRIVER] : AppReporter.DRIVER.PROFILE_KEYS.LOCAL_WARNING_DRIVER,
            [ AppReporter.parameters.DRIVER.TYPE.LOCAL_ERROR_DRIVER] : AppReporter.DRIVER.PROFILE_KEYS.LOCAL_ERROR_DRIVER,
            [ AppReporter.parameters.DRIVER.TYPE.LOCAL_CUSTOM_DRIVER] : AppReporter.DRIVER.PROFILE_KEYS.LOCAL_CUSTOM_DRIVER,
            [ AppReporter.parameters.DRIVER.TYPE.REQUEST_DRIVER ] : AppReporter.DRIVER.PROFILE_KEYS.REQUEST_DRIVER,
            [ AppReporter.parameters.DRIVER.TYPE.LOCAL_ALERT_DRIVER ] : AppReporter.DRIVER.PROFILE_KEYS.LOCAL_ALERT_DRIVER,

        }


        AppReporter.DRIVER.DEFAULT_OUTPUT_MAP = AppReporter.DRIVER.DEFAULT_OUTPUT_MAP || {
            // reportLevel : driverProfileID
            [ AppReporter.parameters.LEVEL.INFO ] : AppReporter.DRIVER.DRIVER_TYPE_MAPPER[ AppReporter.parameters.DRIVER.TYPE.LOCAL_INFO_DRIVER],
            [ AppReporter.parameters.LEVEL.DEBUG ] : AppReporter.DRIVER.DRIVER_TYPE_MAPPER[AppReporter.parameters.DRIVER.TYPE.LOCAL_DEBUG_DRIVER],
            [ AppReporter.parameters.LEVEL.WARNING ] : AppReporter.DRIVER.DRIVER_TYPE_MAPPER[AppReporter.parameters.DRIVER.TYPE.LOCAL_WARNING_DRIVER],
            [ AppReporter.parameters.LEVEL.ERROR ] : AppReporter.DRIVER.DRIVER_TYPE_MAPPER[AppReporter.parameters.DRIVER.TYPE.LOCAL_ERROR_DRIVER],
        }

        AppReporter.DRIVER.PROFILES = AppReporter.DRIVER.PROFILES ||  {
            [AppReporter.DRIVER.PROFILE_KEYS.LOCAL_CUSTOM_DRIVER]: new DriverProfile({
                id: 'custom-local-logging',
                subjectType: AppReporter.DRIVER.SUBJECT_TYPE.OBJECT,
                parameters: {
                    [this.__BASE_DRIVER_ALLOCATION_TYPE]: {
                        message: { default: '', required: true, type: 'string' },
                        fontcolor: { default: 'orange', required: false, type: 'string' },
                        fontweight: { default: 'bold', required: false, type: 'string' },
                        fontstyle: { default: 'italics', required: false, type: 'string' },
                        metadata: { default: {}, required: false, type: 'object' }
                    }
                },
                validator: (subject) => subject === console ? AppReporter.DRIVER.VALIDATION_STATUS.VALID : AppReporter.DRIVER.VALIDATION_STATUS.INVALID,

                // Update the output function to include styled output
                outputFunction: (outputDetails) => {

                    //debugger
                    const { driver, driverType , message, fontcolor, fontweight, fontstyle, metadata } = outputDetails
                    const defaultStyle = `color: ${fontcolor}; font-weight: ${fontweight}; font-style: ${fontstyle};`

                    driver.log(`%c${message}`, defaultStyle);
                },

                allocation_series_type: AppReporter.DRIVER.ALLOCATION_SERIES_TYPE.STATIC,
                allocation_process: (type) => {
                    return console;
                },  // No special allocation needed for console
                deallocation_process: (type) => {},  // No special deallocation needed for console
                sanitizeInput: true,
                sanitizeFunction: consoleSanitization  // Example regex to remove angle brackets
            })
            ,
            // Preset driver for console logging
            [AppReporter.DRIVER.PROFILE_KEYS.LOCAL_INFO_DRIVER]: new DriverProfile({
                id: 'local-info-logging',
                subjectType: AppReporter.DRIVER.SUBJECT_TYPE.OBJECT,
                parameters: {
                    [this.__BASE_DRIVER_ALLOCATION_TYPE]: {
                        message: { default: '', required: true, type: 'string' },
                        metadata: { default: {}, required: false, type: 'object' }
                    }
                },
                validator: (subject) => subject === console ? AppReporter.DRIVER.VALIDATION_STATUS.VALID : AppReporter.DRIVER.VALIDATION_STATUS.INVALID,

                // Update the output function to include styled output
                outputFunction: (outputDetails) => {
                    const { driver, driverType ,message } = outputDetails
                    driver.log(`${message}`);
                },

                allocation_series_type: AppReporter.DRIVER.ALLOCATION_SERIES_TYPE.STATIC,
                allocation_process: (type) => {
                    return console;
                },  // No special allocation needed for console
                deallocation_process: (type) => {},  // No special deallocation needed for console
                sanitizeInput: true,
                sanitizeFunction: consoleSanitization  // Example regex to remove angle brackets
            })
            ,
            [ AppReporter.DRIVER.PROFILE_KEYS.LOCAL_DEBUG_DRIVER ] : new DriverProfile({
                id: 'local-logging',
                subjectType: AppReporter.DRIVER.SUBJECT_TYPE.OBJECT,
                parameters : {
                    [this.__BASE_DRIVER_ALLOCATION_TYPE]: {
                        message: { default: '', required: true, type: 'string' },
                        metadata: { default: {}, required: false, type: 'object' }
                    }
                },
                validator: (subject) => subject === console ? AppReporter.DRIVER.VALIDATION_STATUS.VALID : AppReporter.DRIVER.VALIDATION_STATUS.INVALID,
                outputFunction: (outputDetails) => {
                    const { driver, driverType , message, metadata } = outputDetails
                    driver.log(`${message}`)
                },
                allocation_series_type: AppReporter.DRIVER.ALLOCATION_SERIES_TYPE.STATIC,
                allocation_process: (type) => {
                   return console
                } ,  // No special allocation needed for console
                deallocation_process: (type) => {},  // No special deallocation needed for console
                sanitizeInput: true,
                sanitizeFunction: consoleSanitization  // Example regex to remove angle brackets
            }),

            // Preset driver for console warnings
            [ AppReporter.DRIVER.PROFILE_KEYS.LOCAL_WARNING_DRIVER ]: new DriverProfile({
                id: 'local-warning',
                subjectType: AppReporter.DRIVER.SUBJECT_TYPE.OBJECT,
                parameters : {
                    [this.__BASE_DRIVER_ALLOCATION_TYPE]: {
                        message: { default: '', required: true, type: 'string' },
                        metadata: { default: {}, required: false, type: 'object' }
                    }
                },
                validator: (subject) => subject === console ? AppReporter.DRIVER.VALIDATION_STATUS.VALID : AppReporter.DRIVER.VALIDATION_STATUS.INVALID,
                sanitizeInput: true,
                sanitizeFunction: consoleSanitization,
                outputFunction: (outputDetails) => {
                    const { driver, driverType , message, metadata } = outputDetails
                    driver.warn(`${message}`)
                } ,
                allocation_series_type: AppReporter.DRIVER.ALLOCATION_SERIES_TYPE.STATIC,
                allocation_process: (type) => console,  // No special allocation needed for console
                deallocation_process: () => {},  // No special deallocation needed for console
            }),

            // Preset driver for console errors
            [ AppReporter.DRIVER.PROFILE_KEYS.LOCAL_ERROR_DRIVER ]: new DriverProfile({
                id: 'local-error',
                subjectType: AppReporter.DRIVER.SUBJECT_TYPE.OBJECT,
                parameters : {
                    base: {
                        message: { default: '', required: true, type: 'string' },
                        metadata: { default: {}, required: false, type: 'object' }
                    }
                },
                validator: (subject) => subject === console ? AppReporter.DRIVER.VALIDATION_STATUS.VALID : AppReporter.DRIVER.VALIDATION_STATUS.INVALID,
                outputFunction: (outputDetails) => {
                    const { driver, driverType , message } = outputDetails;
                    driver.error(`${message}`)
                },
                allocation_series_type: AppReporter.DRIVER.ALLOCATION_SERIES_TYPE.STATIC,
                allocation_process: (type) => console,  // No special allocation needed for console
                deallocation_process: (type) => {},  // No special deallocation needed for console,
                sanitizeInput: true,
                sanitizeFunction: consoleSanitization  // Example regex to remove angle brackets

            }),

            // Preset driver for alert dialogs
            [ AppReporter.DRIVER.PROFILE_KEYS.LOCAL_ALERT_DRIVER ]: new DriverProfile({
                id: 'alert',
                subjectType: AppReporter.DRIVER.SUBJECT_TYPE.OBJECT,
                parameters : {
                    [this.__BASE_DRIVER_ALLOCATION_TYPE]: {
                        message: { default: '', required: true, type: 'string' },
                        metadata: { default: {}, required: false, type: 'object' }
                    }
                },
                validator: (subject) => subject === window ? AppReporter.DRIVER.VALIDATION_STATUS.VALID : AppReporter.DRIVER.VALIDATION_STATUS.INVALID,
                outputFunction: (outputDetails) => {
                    const { driver, driverType , message, metadata } = outputDetails;
                    driver.alert(`${message}\n${metadata}`)
                },
                allocation_series_type: AppReporter.DRIVER.ALLOCATION_SERIES_TYPE.STATIC,
                allocation_process: (type) => window,  // No special allocation needed for alert
                deallocation_process: (type) => {},  // No special deallocation needed for alert
                sanitizeInput: true,
                sanitizeFunction: consoleSanitization  // Example regex to remove angle brackets

            }),

            // Preset driver for network logging via fetch
            [ AppReporter.DRIVER.PROFILE_KEYS.REQUEST_DRIVER ]: new DriverProfile({
                id: 'web-request',
                subjectType: AppReporter.DRIVER.SUBJECT_TYPE.CLASS,
                allocation_types: ['fetch', 'xhr'],
                parameters : {
                    [this.__BASE_DRIVER_ALLOCATION_TYPE]: { // defaults to FETCH
                        silentMode : { default: false, required: false, type: 'boolean' },
                        metadata: { default: {}, required: false, type: 'object' },
                        method: { default: 'POST', required: true, type: 'string' },
                        message: { default: '', required: true, type: 'string' },
                        severity: { default: 'LOG_LEVEL', required: true, type: 'string' },
                        destination: { default: '', required: true, type: 'string' },
                        headers : {
                            default: { 'Content-Type': 'application/json' },
                            required: true,
                            type: 'object' }
                    },fetch: {
                        silentMode : { default: false, required: false, type: 'boolean' },
                        metadata: { default: {}, required: false, type: 'object' },
                        method: { default: 'POST', required: true, type: 'string' },
                        message: { default: '', required: true, type: 'string' },
                        severity: { default: 'LOG_LEVEL', required: true, type: 'string' },
                        destination: { default: '', required: true, type: 'string' },
                        headers : {
                            default: { 'Content-Type': 'application/json' },
                            required: true,
                            type: 'object' }
                    },
                    xmlHttpRequestNetwork: {
                        silentMode : { default: false, required: false, type: 'boolean' },
                        metadata: { default: {}, required: false, type: 'object' },
                        method: { default: 'POST', required: true, type: 'string' },
                        message: { default: '', required: true, type: 'string' },
                        severity: { default: 'LOG_LEVEL', required: true, type: 'string' },
                        destination: { default: '', required: true, type: 'string' },
                        headers : {
                            default: { 'Content-Type' : 'application/json;charset=UTF-8' },
                            required: true,
                            type: 'object' }
                    }
                },
                validator: (subject) => subject === window || (subject instanceof XMLHttpRequest) ? AppReporter.DRIVER.VALIDATION_STATUS.VALID : AppReporter.DRIVER.VALIDATION_STATUS.INVALID,
                outputFunction: (outputDetails) => {
                    const { driver, driverType , message, metadata, severity, destination, method, headers, silentMode } = outputDetails
                    metadata.log_severity = severity
                    if (driverType==='xhr') {
                        const xhr = driver;
                        xhr.open(method, destination, true);

                        Object.keys( headers ).forEach( headerKey => xhr.setRequestHeader( headerKey, headers[headerKey] ) )

                        xhr.onreadystatechange = function () {
                            if (xhr.readyState === 4) {
                                if (xhr.status >= 200 && xhr.status < 300) {
                                    if (!silentMode) console.log(`XMLHttpRequest log sent: ${xhr.status}`);
                                } else {
                                    console.error(`Failure logging report ${metadata.reportCode}: ${xhr.status}`);
                                }
                            }
                        };
                        xhr.send(JSON.stringify({ message, metadata }));

                    } else if (driverType === this.__BASE_DRIVER_ALLOCATION_TYPE || (driverType === 'fetch')) {

                        const handleSuccess =
                            (requestContext) => { if (!silentMode) console.log(`Network log ${metadata.reportCode} successful: ${requestContext.status}`) };
                        const handleError =
                            (requestContext) => { if (!silentMode) console.error(`Network log ${metadata.reportCode} failed:`, requestContext) };

                        fetch(destination, {
                            method: method,
                            headers: headers,
                            body: JSON.stringify({ message, metadata })
                        })
                            .then(handleSuccess)
                            .catch(handleError);
                    }


                },
                allocation_series_type: AppReporter.DRIVER.ALLOCATION_SERIES_TYPE.DYNAMIC,
                allocation_process: (type) => type === 'xhr' ? new XMLHttpRequest() : window,  // No special allocation needed for fetch
                deallocation_process: (type) => {
                    return
                },  // No special deallocation needed for fetch
                sanitizeInput: true,
                sanitizeFunction: webRequestSanitization  // Example regex to remove angle brackets

            })
            // Support for additional drivers can be added here...
        };

        //debugger

        Object.freeze( AppReporter.DRIVER )

        // --------------------

        AppReporter.__generalStringToObjectMapper = function (templateString, object) {
            if (templateString===undefined) return ''
            return templateString.replace(/__{(.*?)}__/g, (match, key) => {
                // Check if the key exists in the object
                if (object.hasOwnProperty(key)) {
                    return object[key];  // Replace with the object value
                }
                // If key not found, return the original placeholder
                return match;
            });
        }

        Object.freeze(AppReporter.__generalStringToObjectMapper)

        // --------------------

        this.__ID = details.id;
        this.__parentReporter = details.parentReporter;

        const globalScope = details.globalScope;
        const globalCachability = details.globalCachabilty;
        const globalOutputMask = details.globalOutputMask;
        const defaultOutputMask = '{type} - {message}';
        const defaultScope ='default';
        const defaultCachability = true;

        // Define individual validation functions for each property

        // Validates the 'type' property
        const validateType = (value) => {
            if (typeof value === 'string' && value.trim().length > 0) {
                return true;
            } else {
                console.warn(`Validation failed for 'type': Expected a non-empty string, got ${value}.`);
                return false;
            }
        };

        // Validates the 'levels' property
        const validateLevels = (value) => {
            if (Array.isArray(value) && value.every(level => Object.values(AppReporter.parameters.LEVEL).includes(level))) {
                return true;
            } else {
                console.warn(`Validation failed for 'levels': Expected an array of valid levels per AppReporter.parameters.LEVEL, got ${value}.`);
                return false;
            }
        };

        // Validates the 'severities' property
        const validateSeverities = (value) => {
            if (Array.isArray(value) && value.every(severity => Object.values(AppReporter.parameters.SEVERITY).includes(severity))) {
                return true;
            } else {
                console.warn(`Validation failed for 'severities': Expected an array of valid severities per AppReporter.parameters.severity, got ${value}.`);
                return false;
            }
        };

        // Validates the 'scope' property
        const validateScope = (value) => {
            if (typeof value === 'string' || value === undefined) {
                return true;
            } else {
                console.warn(`Validation failed for 'scope': Expected a string or undefined, got ${value}.`);
                return false;
            }
        };

        // Validates the 'protocols' property
        const validateProtocols = (value) => {
            if (typeof value === 'object' || value === undefined) {
                return true;
            } else {
                console.warn(`Validation failed for 'protocols': Expected an object or undefined, got ${value}.`);
                return false;
            }
        };

        // Validates the 'cachable' property
        const validateCachable = (value) => {
            if (typeof value === 'boolean' || value === undefined) {
                return true;
            } else {
                console.warn(`Validation failed for 'cachable': Expected a boolean or undefined, got ${value}.`);
                return false;
            }
        };

        // Validates the 'outputMask' property
        const validateOutputMask = (value) => {
            if (typeof value === 'string' || value === undefined) {
                return true;
            } else {
                console.warn(`Validation failed for 'outputMask': Expected a string or undefined, got ${value}.`);
                return false;
            }
        };

        // Schema validation rules
        const rules = {
            type: validateType,
            levels: validateLevels,
            severities: validateSeverities,
            scope: validateScope,
            protocols: validateProtocols,
            cachable: validateCachable,
            outputMask: validateOutputMask,
            metadataMask: validateOutputMask
        };

        const requiredProps = ['type', 'levels', 'severities', 'scope']

        // Validate each schema before creating reportSchema instances
        const ARRAY_TYPE = 'array';
        const MAP_TYPE = 'object';
        const SCHEMAS_TYPE = Array.isArray( schemas ) ? ARRAY_TYPE : typeof schemas;

        this.__schemas = {}
        this.__scopeCodes = {}
        this.__vault = {}
        this.__childrenReporters = {}

        this.__defaultScope = globalScope || defaultScope

        // Ensure schema object consistency
        // Review protocols to and adjust schemas if neccessary
        function ADJUST_SCHEMA(CURRENT_SCHEMA){
            const levelRange = []
            const severityRange = []
            const protocols = Object.keys(CURRENT_SCHEMA.protocols)
            protocols.forEach( protocol => {
                const CURRENT_PROTOCOL = CURRENT_SCHEMA.protocols[ protocol ]
                CURRENT_PROTOCOL.level =
                    typeof CURRENT_PROTOCOL.level !== 'string' ?
                        AppReporter.parameters.LEVEL.DEBUG : CURRENT_PROTOCOL.level;
                CURRENT_PROTOCOL.severity =
                    typeof CURRENT_PROTOCOL.level !== 'string' ?
                        AppReporter.parameters.SEVERITY.MAJOR : CURRENT_PROTOCOL.severity
                if ( !levelRange.includes( CURRENT_PROTOCOL.level ) )
                    levelRange.push(CURRENT_PROTOCOL.level)
                if ( !severityRange.includes( CURRENT_PROTOCOL.severity ) )
                    severityRange.push(CURRENT_PROTOCOL.severity)
            } )
            CURRENT_SCHEMA.levels = levelRange
            CURRENT_SCHEMA.severities = severityRange
        }

        let SCHEMA_OBJECTS = schemas



        switch (SCHEMAS_TYPE) {
            case ARRAY_TYPE:

                SCHEMA_OBJECTS = {}

                schemas.forEach( SCHEMA_OBJECT => {
                    const SCHEMA_TYPE = SCHEMA_OBJECT.type;
                    SCHEMA_OBJECTS[ SCHEMA_TYPE ] = SCHEMA_OBJECT
                })

            case MAP_TYPE:

                const SCHEMA_TYPES = Object.keys( SCHEMA_OBJECTS )
                SCHEMA_TYPES.forEach(
                    SCHEMA_TYPE => {
                        let logMessage = `Reporter - ${this.__ID}: `
                        let schemaStr = '';
                        //let tempRequiredProps = []
                        const CURRENT_SCHEMA_OBJECT = SCHEMA_OBJECTS[ SCHEMA_TYPE ]
                        CURRENT_SCHEMA_OBJECT.type = SCHEMA_TYPE;
                        CURRENT_SCHEMA_OBJECT.scope = globalScope !== undefined ? globalScope :
                            CURRENT_SCHEMA_OBJECT.scope || defaultScope;
                        CURRENT_SCHEMA_OBJECT.cachable =
                            CURRENT_SCHEMA_OBJECT.cachable ||
                            (globalCachability !== undefined ? globalCachability : defaultCachability);
                        CURRENT_SCHEMA_OBJECT.outputMask = CURRENT_SCHEMA_OBJECT.outputMask ||
                            (globalOutputMask !== undefined ? globalOutputMask : defaultOutputMask);
                        CURRENT_SCHEMA_OBJECT.protocols = CURRENT_SCHEMA_OBJECT.protocols || {}
                        if ( Object.keys(CURRENT_SCHEMA_OBJECT.protocols).length > 0 ) ADJUST_SCHEMA(CURRENT_SCHEMA_OBJECT)
                        //if (CURRENT_SCHEMA_OBJECT.levels.includes( AppReporter.parameters.LEVEL.ERROR ) ) {

                            //tempRequiredProps = tempRequiredProps.concat( requiredProps )
                            //tempRequiredProps.push('parser')
                        //}
                        const SCHEMA_VALIDATION_RESULT = validateSchema(CURRENT_SCHEMA_OBJECT,
                            reportSchema,
                            rules,
                            requiredProps)
                        if (SCHEMA_VALIDATION_RESULT.isValid === SCHEMA_VALIDATION_RESULT.validationKey.VALID) {
                            const SCHEMA = SCHEMA_VALIDATION_RESULT.payload;
                            const SCHEMA_SCOPE = SCHEMA.scope;
                            const SCHEMA_TYPE = SCHEMA.type;

                            this.__schemas[ SCHEMA_SCOPE ] =
                                this.__schemas[ SCHEMA_SCOPE ] ||  {};
                            this.__schemas[ SCHEMA_SCOPE ][ SCHEMA_TYPE ] =
                                this.__schemas[ SCHEMA_SCOPE ][ SCHEMA_TYPE ] || {}
                            this.__schemas[ SCHEMA_SCOPE ][ SCHEMA_TYPE ] = SCHEMA
                            logMessage += `Adding report schema ${SCHEMA.type} to vault under scope ${SCHEMA.scope}`


                            let scopeMap = { scope: SCHEMA_SCOPE, type: SCHEMA_TYPE, protocol: undefined }

                            Object.keys(SCHEMA.protocols).forEach( protocol => {
                                scopeMap = { scope: SCHEMA_SCOPE, type: SCHEMA_TYPE, protocol: protocol }
                                //scopeMap.protocol = protocol

                                const PROTOCOL_CODE = SCHEMA.protocols[ protocol ].code
                                if (this.__scopeCodes[ PROTOCOL_CODE ] !== undefined){
                                    let logMessage = `Code collision of code ${ PROTOCOL_CODE } for protocol ${ protocol }.
                                    Initial protocol ${ this.__scopeCodes[ PROTOCOL_CODE ].protocol }
                                    `



                                    console.warn(logMessage)
                                }

                                this.__scopeCodes[ PROTOCOL_CODE ] = scopeMap
                            } )



                            this.__scopeCodes[ SCHEMA.reportCode ] = scopeMap

                        } else logMessage +=
                                `Unable to add report schema object ${ JSON.stringify(CURRENT_SCHEMA_OBJECT.type || 'NON_TYPED') } to reporter ${this.__ID}.
                        please review reporter setup`;

                        if (!this.__SILENT_MODE ) console.log(logMessage)
                        if (schemaStr.length !== 0) console.log(schemaStr)
                    } )
                break
            default:
                const logMessage =
                    `ILLEGAL SCHEMA PARAMETER TYPE for reporter ${this.__ID}.
                 Please Review reporter setup`
                console.log(logMessage)
        }

        // Define parser function map
        this.__parserFunctionMap = {};
        this.__parserFunctionMap[AppReporter.parameters.PARSER.error] = function (error) {

            return {
                error_message: error.message,
                stack: error.stack,
                timestamp: new Date().toISOString()
            };
        };

        Object.freeze(AppReporter.parameters);

        this.__outputDrivers = {}

        // affix adapter

        this.__modeAdapter = details.modeAdapter;

        this.__disclaimerMap = {}



    }

    getReportCodes(reportType, scope=this.__defaultScope){

        const codes = {}

        if (this.__schemas[ scope ] === undefined ){
            console.warn(`0 codes returned for report scope ${scope}`)
            return codes
        }

        const reportSchema = this.__schemas[ scope ][ reportType ]

        if (reportSchema === undefined ){
            console.warn(`0 codes returned for report type ${ reportType } scope ${scope}`)
            return codes
        }

        const protocols = Object.keys(reportSchema.protocols)

        if ( protocols.length > 0 ){
            protocols.forEach( protocol => {

                codes[ protocol ] = reportSchema.protocols[ protocol ].code

            })
        } else {
            codes[ reportType ] = reportSchema.reportCode
        }

        //console.log(`${ Object.keys(codes).length } codes returned for report type ${ reportType } scope ${scope}`)

        return codes

    }


	report(reportIdentifier, details = {}) {
  if (this.__parentReporter != undefined) {
    // TODO: Remember to complete the propagation logic
    return;
  }

  // 1) Resolve schema by code
  const generalReportSchema = this.getReportSchema(reportIdentifier);
  if (!generalReportSchema) {
    console.warn(`Invalid report identifier: ${reportIdentifier}`);
    return;
  }

  // 2) Merge protocol/defaults with call details
  const resolved = this.mergeReportDetails(generalReportSchema, details);
  resolved.message = resolved.message || '';

  // Mode gate (default allow if no adapter)
  let outputResult = true;
  let current_mode = undefined;

  const adapter = this.__modeAdapter;
  if (adapter) {
    adapter.onCurrentMode((subjects) => {
      current_mode = subjects.mode;
      const rules = subjects.rules?.OUTPUT;
      const getRule = subjects.GET_OUTPUT_RULE;
      if (typeof getRule === 'function') {
        outputResult = !!getRule(
          current_mode,
          rules,
          resolved.level,
          resolved.severity
        );
      }
    });
  }

  // 3) Determine driver if we’re going to output
  let driverProfile = null;
  let driver = null;
  let validated = null;
  let driverFound = false;

  if (outputResult) {
    driverProfile = this.determineDriverProfile(resolved);
    if (!driverProfile) {
      console.warn(`No suitable driver found for: ${reportIdentifier}`);
    } else {
      driverFound = true;

      // 4) Validate & sanitize
      validated = this.validateDriverParameters(driverProfile, resolved);
      if (validated.result !== AppReporter.DRIVER.VALIDATION_STATUS.VALID) {
        console.warn(`Driver parameter validation failed for: ${reportIdentifier}`);
        return;
      }
      if (driverProfile.sanitizeInput) {
        resolved.message = driverProfile.sanitizeFunction(resolved.message);
      } else {
        const dtype = 'SANITIZATION';
        this.__disclaimerMap[details.scope] = this.__disclaimerMap[details.scope] || {};
        this.__disclaimerMap[details.scope][details.code] = this.__disclaimerMap[details.scope][details.code] || {};
        if (!this.__disclaimerMap[details.scope][details.code][dtype]) {
          console.warn(`Warning: sanitization disabled for ${reportIdentifier}`);
          this.__disclaimerMap[details.scope][details.code][dtype] = true;
        }
      }

      // 5) Allocate driver
      driver = this.allocateDriver(driverProfile, validated.payload.driverType);
      if (!driver) {
        console.warn(`Driver allocation failed for: ${reportIdentifier}`);
        return;
      }

      // 6) Build output payload
      const reportCode = resolved.code;
      const scopeObj = this.__scopeCodes[reportCode];
      const meta = Object.assign({}, resolved.metadata || {});

      meta.level     = deobfuscate(AppReporter.parameters.LEVEL, resolved.level);
      meta.severity  = deobfuscate(AppReporter.parameters.SEVERITY, resolved.severity);
      meta.timestamp = new Date().toISOString();
      meta.mode      = current_mode;
      meta.code      = reportCode;
      meta.protocol  = scopeObj?.protocol;
      meta.scope     = scopeObj?.scope;
      meta.type      = (scopeObj?.type || '').toLowerCase();

      const outputMask    = resolved.outputMask;
      const metadataMask  = resolved.metadataMask;
      const OUTPUT_OBJECT = {
        MESSAGE:  AppReporter.__generalStringToObjectMapper(outputMask, { ...validated.payload, ...meta }),
        METADATA: AppReporter.__generalStringToObjectMapper(metadataMask, meta)
      };
      const generalMask = '__{METADATA}__\t__{MESSAGE}__\t';

      const outputDetails = {
        ...validated.payload,
        driver,
        message: AppReporter.__generalStringToObjectMapper(generalMask, OUTPUT_OBJECT),
        metadata: meta
      };

      // 7) Output
      driverProfile.outputFunction(outputDetails);
    }
  }

  // 8) Cache if allowed
  if (resolved.cachable !== false) {
    // store normalized structure (even if not output)
    this.cacheReport(reportIdentifier, {
      message:  resolved.message,
      metadata: resolved.metadata || {},
      level:    resolved.level,
      severity: resolved.severity,
      driver:   driverFound ? driverProfile?.id : undefined,
      driverConfigurations: resolved.driverConfigurations,
      code: resolved.code
    });
  }
}

    
    getReportSchema(reportIdentifier) {
        //let [reportType, scope] = reportIdentifier.split(':');
        const reportMap = this.__scopeCodes[ reportIdentifier ]
        if (reportMap === undefined) return null
        const reportType = reportMap.type
        const scope = reportMap.scope
        const protocol = reportMap.protocol
        const schemaScope = scope || this.__defaultScope;



        if (this.__schemas[schemaScope] && this.__schemas[schemaScope][reportType]) {
            const protocolObj =
                protocol !== undefined ?
                    this.__schemas[schemaScope][reportType].protocols[ protocol ] || undefined : undefined;
            let schema = this.__schemas[schemaScope][reportType]
            schema =protocol !== undefined ? this.mergeReportDetails( schema, protocolObj ) : schema;
            return schema
        }
        return null;
    }

    mergeReportDetails(reportSchema, details) {
        const mergedDetails = { ...reportSchema, ...details };
        delete mergedDetails.levels
        delete mergedDetails.severities
        delete mergedDetails.protocols
        return mergedDetails;
    }

    determineDriverProfile(details) {
        // Determine driver profile based on the merged details and the schema settings

        let driverConfigs = details.driverConfigurations
        let driver;
        let driverParameters;
        if (driverConfigs !== undefined){
            driver = driverConfigs[ AppReporter.parameters.DRIVER.CONFIGURATION.DRIVER ]
            driver = AppReporter.DRIVER.DRIVER_TYPE_MAPPER[ driver ] // use profile key as actual driver
            // name is not public facing
            //driverParameters = driverConfigs[ AppReporter.parameters.DRIVER.CONFIGURATION.PARAMETERS ]
        }

        //debugger

        const reportLevel = details.level;
        driver = driver !== undefined ? driver : AppReporter.DRIVER.DEFAULT_OUTPUT_MAP[ reportLevel ];

        //const profileKey = AppReporter.DRIVER.PROFILE_KEYS[ driver ];
        const profile = AppReporter.DRIVER.PROFILES[ driver ]
        return profile || null;
    }

    validateDriverParameters(driverProfile, details) {

        const validationResult = {
            result : AppReporter.DRIVER.VALIDATION_STATUS.INVALID,
            payload : {}
        }
        let driverConfigs = details.driverConfigurations || {}
        let driverConfigParams =  driverConfigs[ AppReporter.parameters.DRIVER.CONFIGURATION.PARAMETERS ] || {}
        let driverType = driverConfigs[ AppReporter.parameters.DRIVER.CONFIGURATION.DRIVER_TYPE ]
        driverType = driverProfile.allocation_types !== undefined ?
            (driverProfile.allocation_types.includes(driverType) ?
                driverType : this.__BASE_DRIVER_ALLOCATION_TYPE)
            : this.__BASE_DRIVER_ALLOCATION_TYPE
        driverConfigParams.message = details.message


        const parameterMap = driverProfile.parameters[ driverType ];
        for (const param in parameterMap) {
            const paramMeta = parameterMap[param];
            if (paramMeta.required && (driverConfigParams[param] === undefined || driverConfigParams[param] === null)) {
                console.warn(`Required parameter missing: ${param}`);
                return validationResult;
            }
            if ( !paramMeta.required && (driverConfigParams[param] === undefined) ) { driverConfigParams[param] = paramMeta.default; }

            if (paramMeta.type && typeof driverConfigParams[param] !== paramMeta.type) {
                console.warn(`Invalid parameter type for ${param}: expected ${paramMeta.type}, got ${typeof details[param]}`);
                return validationResult;
            }

            validationResult.payload[ param ] = driverConfigParams[param] || paramMeta.default

        }

        validationResult.payload.driverType = driverType
        validationResult.result = AppReporter.DRIVER.VALIDATION_STATUS.VALID
        return validationResult;
    }

    allocateDriver(driverProfile,allocationType) {
        if (driverProfile.allocation_series_type === AppReporter.DRIVER.ALLOCATION_SERIES_TYPE.STATIC) {
            if (!this.__outputDrivers[driverProfile.id]) {
                this.__outputDrivers[driverProfile.id] = driverProfile.allocation_process(allocationType);
            }
            return this.__outputDrivers[driverProfile.id];
        } else if (driverProfile.allocation_series_type === AppReporter.DRIVER.ALLOCATION_SERIES_TYPE.DYNAMIC) {
            return driverProfile.allocation_process(allocationType);
        }
        return null;
    }

    // Replace cacheReport() with this version
cacheReport(reportIdentifier, normalized) {
  const record = {
    reportIdentifier,
    code:       normalized.code,
    scope:      this.__scopeCodes[normalized.code]?.scope,
    type:       this.__scopeCodes[normalized.code]?.type,
    protocol:   this.__scopeCodes[normalized.code]?.protocol,
    message:    normalized.message,
    metadata:   normalized.metadata || {},
    level:      deobfuscate(AppReporter.parameters.LEVEL, normalized.level),
    severity:   deobfuscate(AppReporter.parameters.SEVERITY, normalized.severity),
    outputDriverId: normalized.driver,
    driverConfigurations: normalized.driverConfigurations || {},
    wasOutputted: !!normalized.driver,
    timestamp: new Date().toISOString()
  };

  if (!this.__vault[reportIdentifier]) this.__vault[reportIdentifier] = [];
  this.__vault[reportIdentifier].push(record);
}

    
query(filters = {}) {
  const {
    since,           // ISO or Date
    until,           // ISO or Date
    level,           // "info" | "debug" | "warning" | "error" | "custom"
    severity,        // "minor" | "major" | "critical" | "fatal"
    scope, type, protocol, code,
    text,            // substring match in message
    metadataWhere    // (meta) => boolean
  } = filters;

  const toMs = (d) => (d instanceof Date ? d.getTime() : (d ? new Date(d).getTime() : undefined));
  const t0 = toMs(since);
  const t1 = toMs(until);

  const all = Object.values(this.__vault).flat();

  return all.filter(rec => {
    const ts = new Date(rec.timestamp).getTime();
    if (t0 && ts < t0) return false;
    if (t1 && ts > t1) return false;
    if (level    && String(rec.level).toLowerCase()    !== String(level).toLowerCase()) return false;
    if (severity && String(rec.severity).toLowerCase() !== String(severity).toLowerCase()) return false;
    if (scope    && rec.scope    !== scope) return false;
    if (type     && rec.type     !== type)  return false;
    if (protocol && rec.protocol !== protocol) return false;
    if (code     && rec.code     !== code)  return false;
    if (text     && !(rec.message || '').toLowerCase().includes(String(text).toLowerCase())) return false;
    if (typeof metadataWhere === 'function' && !metadataWhere(rec.metadata || {})) return false;
    return true;
  });
}

// Add this alongside getReportCodes
getCodes(type, scope = this.__defaultScope) {
  return this.getReportCodes(type, scope);
}

}



// 1) Define schema
const schemas = {
  Permission: {
    levels:     [AppReporter.parameters.LEVEL.INFO, AppReporter.parameters.LEVEL.ERROR],
    severities: [AppReporter.parameters.SEVERITY.MINOR, AppReporter.parameters.SEVERITY.MAJOR],
    scope: "loader",
    outputMask: "[{type}] {message}",
    protocols: {
      MALFORMED_SCOPE_KEY_PARENT: {
        level:    AppReporter.parameters.LEVEL.ERROR,
        severity: AppReporter.parameters.SEVERITY.MAJOR,
        code:     "E200001",
        outputMask: "INVALID PARENT SCOPE __{parentScope}__"
      },
      MALFORMED_SCOPE_KEY_CHILD: {
        level:    AppReporter.parameters.LEVEL.ERROR,
        severity: AppReporter.parameters.SEVERITY.MAJOR,
        code:     "E200002",
        outputMask: "INVALID SCOPE __{scope}__"
      }
    }
  }
};

// 2) Mode rules (always log ERROR, silence INFO in prod)
const adapter = {
  onCurrentMode(cb){
    cb({
      mode: "production",
      rules: { OUTPUT: {} },
      GET_OUTPUT_RULE: (mode, _rules, level, _sev) =>
        level === AppReporter.parameters.LEVEL.ERROR
    });
  }
};

// 3) Create reporter
const reporter = new AppReporter(schemas, { id: "permissionLogs", modeAdapter: adapter });

// 4) Get codes and report a protocol error
const codes = reporter.getReportCodes("Permission", "loader");
reporter.report(codes.MALFORMED_SCOPE_KEY_PARENT, {
  message:  "Bad scope pair",
  metadata: { parentScope: "root", scope: "child" }
});