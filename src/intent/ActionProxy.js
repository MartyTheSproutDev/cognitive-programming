
import { createID} from "../utility/idUtils.js";

export class ActionProxy {
    constructor({ actions, subjects }) {
        this.actions = actions; // Action definitions (e.g., 'deny')
        this.subjects = subjects; // Map of subjects (e.g., manifest, log)
        this.__interfaceKeyVault = {}
        this.__interfaceActionValidator = (iKey) => {
            const actionName = this.__interfaceKeyVault[iKey]
            if ( actionName ) {
                //console.log(`Action ${actionName} leveraging proxy utility service`)
                return true
            } else return false
        }
        this.__createProxyInterface = (interfaceKey, interfaceAction, interfaceActionParamerCount) => {

            if (interfaceActionParamerCount > 4) {
                console.log(`Unable to securely extend function of ${interfaceActionParamerCount} parameters`)
                return
            }

            // { if ( interfaceActionValidator(interfaceKey) ) { return #ACTION } else return

            const functionSignatureMap = {
                0 : () => { if ( this.__interfaceActionValidator(interfaceKey) ) { return interfaceAction() } else return },
                1:  (a) => { if ( this.__interfaceActionValidator(interfaceKey) ) { return interfaceAction(a) } else return },
                2:  (a,b) => {
                    if ( this.__interfaceActionValidator(interfaceKey) ) {
                        return interfaceAction(a,b)
                    } else return },
                3:  (a,b,c) => { if ( this.__interfaceActionValidator(interfaceKey) ) { return interfaceAction(a,b,c) } else return },
                4:  (a,b,c,d) => { if ( this.__interfaceActionValidator(interfaceKey) ) { return interfaceAction(a,b,c,d) } else return }
            }

            return functionSignatureMap[interfaceActionParamerCount]

        }
    }

    perform(actionName, params) {
        const action = this.actions[actionName];
        if (!action) throw new Error(`Action '${actionName}' is not defined`);

        // Extract relevant subject
        let subject = {};
        if (action.subject && Array.isArray(action.subject) ){
            for (let subIdx =0; subIdx < action.subject.length; subIdx++) {
                const subjectName = action.subject[ subIdx ]
                const currentSubject = this.subjects[ subjectName ]
                if (currentSubject === undefined) continue
                subject[ subjectName ] = currentSubject
            }
        } else if (action.subject) subject = { [action.subject] : this.subjects[action.subject] } // {} is for actions with no parameters
        //if (!subject) throw new Error(`Subject '${action.subject}' is not defined`);

        const updateKey = createID(14,'UD0')

        this.__interfaceKeyVault[updateKey] = actionName;

        const invalidScopeMessage = (us) => `Proxy utility hijacking or misconfiguration. Review usage of action ${actionName} and the leverage of proxy utility ${us} within it's action body scope.`

        subject.proxyUtility = {

            run : (a, p, uk=updateKey) => {
                if (this.__interfaceActionValidator(uk) ) {
                    return this.perform(a,p)
                }
                console.log(invalidScopeMessage('run'))
            }
            ,
            get : (s, uk=updateKey) => {
                if (this.__interfaceActionValidator(uk) ) {

                    const systemMap = {
                        CurrentAction : this.__interfaceKeyVault[uk]
                    }

                    if ( systemMap[s] !== undefined ) return systemMap[s]
                    else return this.get(s)
                }
                console.log(invalidScopeMessage('get'))
            }
            ,
            update : (s, v, uk=updateKey) => {
                if (this.__interfaceActionValidator(uk) ) return this.update( s, v )
                console.log(invalidScopeMessage('update'))
            }
        }


        // Evaluate condition
        const conditionPassed = action.condition(params, this.subjects);
        if (!conditionPassed) {
            console.log(`Action '${actionName}' failed condition check`);
            return false;
        }

        // Execute the action body
        return action.body(params, subject);
        //return true;
    }

    update( subjectID, value ){

        const keyExist = Object.keys(this.subjects).indexOf( subjectID ) !== -1
        if ( keyExist ) this.subjects[ subjectID ] = value

    }

    get( subjectID ){
        const keyExist = this.subjects[subjectID] !== undefined
        if ( keyExist ) return this.subjects[ subjectID ]
    }

    createInterface() {
        const proxy = {};
        Object.keys(this.actions).forEach((actionName) => {
            const action = this.actions[actionName];

            // Dynamically create methods for each action
            proxy[actionName] = (...args) => {
                // Map parameters to the action definition
                const params = {};
                action.parameters.forEach((param, index) => {
                    params[param] = args[index];
                });

                // Call 'perform' with the action name and mapped parameters
                return this.perform(actionName, params);
            };
        });

        return proxy;
    }
}

function actionProxyTest(){

    function authorityVerification(params, subjects) {
        const contextLog = subjects.manifestLog;
        const currentEntryPriority = subjects.getAuthPriority(subjects.getCurrentAuthority());
        const logEntry = contextLog[params.prop];

        // Check if there's a conflict in priority
        if (logEntry) {
            if (logEntry.priority > currentEntryPriority) {
                return false; // Deny if existing entry has higher priority
            }
        }

        // Log the action
        contextLog[params.prop] = { value: params.value, priority: currentEntryPriority };
        return true;
    }

// Define the action map
    const actionMap = {
        deny: {
            parameters: ['prop', 'value'],
            subject: 'manifest',
            condition: authorityVerification,
            body: function (params, subject) {
                if (!subject.denied) subject.denied = {};
                subject.denied[params.prop] = params.value;
            }
        },
        approve: {
            parameters: ['prop', 'value'],
            subject: 'manifest',
            condition: authorityVerification,
            body: function (params, subject) {
                if (!subject.approved) subject.approved = {};
                subject.approved[params.prop] = params.value;
            }
        },
        logAction: {
            parameters: ['action', 'details'],
            subject: 'auditTrail',
            condition: function (params, subjects) {
                return true; // Always log actions
            },
            body: function (params, subject) {
                subject.push({ action: params.action, details: params.details, timestamp: Date.now() });
            }
        }
    };

// Define the subject map
    const subjectMap = {
        manifest: {
            denied: {},
            approved: {}
        },
        manifestLog: {},
        auditTrail: [],
        getAuthPriority: (authority) => {
            const priorityMap = {
                admin: 3,
                user: 1,
                guest: 0
            };
            return priorityMap[authority] || 0;
        },
        getCurrentAuthority: () => 'admin' // Mock current authority for testing
    };

// Create the ActionProxy instance
    const contextProxy = new ActionProxy({ actions: actionMap, subjects: subjectMap });

// Create the context modifier
    const contextModifier = contextProxy.createInterface();


// Test case
    contextModifier.deny('sensitiveProp', 'restrictedValue');
    console.log('Manifest after deny:', subjectMap.manifest);
// Output: { denied: { sensitiveProp: 'restrictedValue' } }


// Test case
    contextModifier.approve('configProp', 'allowedValue');
    console.log('Manifest after approve:', subjectMap.manifest);
// Output: { denied: { sensitiveProp: 'restrictedValue' }, approved: { configProp: 'allowedValue' } }

// Test case
    contextModifier.logAction('deny', { prop: 'sensitiveProp', value: 'restrictedValue' });
    console.log('Audit Trail:', subjectMap.auditTrail);
// Output: [{ action: 'deny', details: { prop: 'sensitiveProp', value: 'restrictedValue' }, timestamp: <timestamp> }]


// Test case
    subjectMap.getCurrentAuthority = () => 'guest'; // Mock lower authority
    contextModifier.deny('sensitiveProp', 'restrictedValueGuest');
    console.log('Manifest after low-priority deny:', subjectMap.manifest);
// Output: { denied: { sensitiveProp: 'restrictedValue' } } // No change, as guest has lower priority
f

    return

}

//actionProxyTest()

//return
