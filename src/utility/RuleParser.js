// TO-DO: REVIEW THIS CLASS AND FINALIZE IMPLEMENTATION TO
// ADD ABSTRACTION TO WILDCARD LAYER



import {createID} from "./idUtils";

export class RuleParser {

    static NAVIGATION_CONTROLLER = {
        PASS: 'pass',
        HALT: 'halt',
    };

    constructor(ruleset, wildcardMap = {}, ruleIndexruleMap = {}, resultMap={}, navigationMap = {}, validationFunction) {


        RuleParser.DEFAULT_RESULT_FUNCTION =
            RuleParser.DEFAULT_RESULT_FUNCTION || createID(8,'RP00')

        this.ruleset = ruleset;
        this.wildcardMap = wildcardMap;
        this.ruleIndexruleMap = ruleIndexruleMap;
        this.resultMap = Object.assign({
            [RuleParser.DEFAULT_RESULT_FUNCTION] : (result)=> {
                return result
            }
        }, resultMap);
        this.ruleEntrySeparator = '.'
        this.navigationMap = Object.assign({
            true: RuleParser.NAVIGATION_CONTROLLER.PASS,
            false: RuleParser.NAVIGATION_CONTROLLER.HALT,
        }, navigationMap);

        this.validationFunction = validationFunction || this._defaultValidationFunction;

        this.wildcardIndexMap = {}

        Object.keys(this.wildcardMap).forEach( wildcard => {

            const wildcardObj = this.wildcardMap[ wildcard ]

            this.wildcardIndexMap[ wildcardObj.atRuleIndex ] =
                this.wildcardIndexMap[ wildcardObj.atRuleIndex ] || []

            const currentWildCardValues = wildcardObj.represents

            this.wildcardIndexMap[ wildcardObj.atRuleIndex ] = this.wildcardIndexMap[ wildcardObj.atRuleIndex ].concat( currentWildCardValues )

        })

    }

    __OBJECT_TRAVERSAL(cache){
        //debugger

        const { currentRuleIndex } = cache;
        const inputArr = cache.inputArray

        const currentRule = inputArr[currentRuleIndex]

        // Base case: if we've processed all input, return the final result
        if (currentRuleIndex >= inputArr.length) {
            //return this._evaluateResult(cache.currentPlace);

            return typeof this.__lastRulePlacement === 'object' ?
                this.__lastRulePlacement[ this.__lastRule ] : this.__lastRulePlacement
        }

        // Validation function is responsible for navigating the rule set
        const validationDetails = {
            currentRuleIndex,
            input: inputArr.join('.'),
            ruleSet: cache.currentPlace,
            currentRule,
            cache, // Pass cache so that the function can use it across calls
        };

        // Call the validation function if next value isn't a wildcard or restricted


        let validationResult = this.validationFunction(validationDetails);

        // If validation passed, continue to the next rule

        const wildcardsValues = this.wildcardIndexMap[ currentRuleIndex ] || []

        const isWithinWildcardScope = wildcardsValues.includes( currentRule )
        //const ruleIsWildCard = this.wildcardMap[ currentRule ] !== undefined;

        if (isWithinWildcardScope) {

            const wildcards = Object.keys( this.wildcardMap )
            wildcards.forEach( wildcard => {

                const wildcardObj = this.wildcardMap[ wildcard ]
                if ( wildcardObj.represents.includes( currentRule ) )
                {
                    cache.currentRule = wildcard;
                    validationResult = true ; //default pass navigation
                }
            } )
        }

        //debugger
        const TraversalDirection = this.navigationMap[ validationResult ]

        if (TraversalDirection === RuleParser.NAVIGATION_CONTROLLER.PASS) {
            cache.currentRuleIndex += 1;  // Move to the next rule
            this.__lastRulePlacement = cache.currentPlace !== undefined ? cache.currentPlace : this.__lastRulePlacement;
            this.__lastRule = cache.currentRule.length !== 0 ? cache.currentRule : (this.__lastRule || currentRule);
            return this.__OBJECT_TRAVERSAL(cache);
        } else {

            return false;  // Validation failed
        }
    }

    __ARRAY_TRAVERSAL(cache) {
        const { currentPlace } = cache;

        if (!Array.isArray(currentPlace)) {
            throw new Error("Invalid ruleset for ARRAY_TRAVERSAL: expected an array of functions");
        }

        // Iterate through the function series
        for (let i = 0; i < currentPlace.length; i++) {
            const validationFn = currentPlace[i];

            if (typeof validationFn !== 'function') {
                throw new Error(`Invalid validation function at index ${i}`);
            }

            // Call the validation function
            const validationResult = validationFn();

            // Get the navigation action from the result
            const TraversalDirection = this.navigationMap[validationResult];

            if (TraversalDirection === RuleParser.NAVIGATION_CONTROLLER.HALT) {
                return false;  // Validation failed, stop the process
            }
        }

        // If all functions pass, return true
        return true;
    }

    validate(input=''){

        const inputArr = input.split(this.ruleEntrySeparator || '.')

        const ruleset = this.ruleset;
        const wildcardMap = this.wildcardMap;
        const validationFunction = this.validationFunction;
        const navigationMap = this.navigationMap;
        const ruleIndexMap = this.ruleIndexruleMap;
        let ruleDetails = {
            currentPlace : ruleset,
            currentRule : '', 
            currentRuleIndex: 0,
            inputArray : inputArr,
            ruleCache : { }
        }
        let TRAVERSAL_FN = undefined
        let ruleset_type = typeof ruleset;
        ruleset_type = ruleset_type === 'object' && Array.isArray(ruleset) ? 'array' : ruleset_type
        let result;
        let resultFunction;
        switch(ruleset_type) {
            case 'object':
                result = this.__OBJECT_TRAVERSAL(ruleDetails)
                break
            case 'array':
                result = this.__ARRAY_TRAVERSAL(ruleDetails)
                break
        }
        //debugger
        resultFunction = this.resultMap[ result ]
        if (result === undefined || result === null){
            resultFunction = this.resultMap.handleUndefined !== undefined ? this.resultMap.handleUndefined
                : this.resultMap[ RuleParser.DEFAULT_RESULT_FUNCTION ]
        }

        resultFunction = resultFunction || this.resultMap[ RuleParser.DEFAULT_RESULT_FUNCTION ]

        result = resultFunction( result )
        return result

    }



    // Main validation entry point
    __validate(input) {
        const inputArr = input.split('.');
        const cache = {
            currentPlace: this.ruleset,  // Start at the root of the ruleset
            inputArr,
            currentRuleIndex: 0
        };

        return this._processTrail(cache);
    }

    // Traverses the trail and passes details to the validation function
    _processTrail(cache) {
        const { currentRuleIndex, inputArr } = cache;

        // Base case: if we've processed all input, return the final result
        if (currentRuleIndex >= inputArr.length) {
            return this._evaluateResult(cache.currentPlace);
        }

        // Validation function is responsible for navigating the rule set
        const validationDetails = {
            currentRule: inputArr[currentRuleIndex],
            currentRuleIndex,
            input: inputArr.join('.'),
            ruleSet: cache.currentPlace,
            cache, // Pass cache so that the function can use it across calls
        };

        // Call the validation function
        const validationResult = this.validationFunction(validationDetails);

        // If validation passed, continue to the next rule
        if (validationResult) {
            cache.currentRuleIndex += 1;  // Move to the next rule
            return this._processTrail(cache);
        } else {
            return false;  // Validation failed
        }
    }

    // Default validation function: can be replaced with a custom one
    _defaultValidationFunction(ruleDetails) {
        const { currentRule, ruleSet, cache } = ruleDetails;
        //const { wildcards } = ruleDetails.utilities;

        //const cache = ruleDetails.cache

        cache.currentPlace = ruleSet[currentRule]; // Move to the next rule level

        // If rule doesn't exist
        if (cache.currentPlace === undefined) return false; // No matching rule or wildcard found

        return true; // Continue processing the next rule
    }

    // Evaluates the final result at the end of the trail
    _evaluateResult(currentPlace) {
        if (typeof currentPlace === 'object') {
            return this._handleTrailResult(currentPlace);
        }
        return currentPlace;  // Final result is a value
    }

    // Handles cases where we reach the end of a trail
    _handleTrailResult(trail) {
        const trails = Object.keys(trail);
        if (trails.length === 0) return false;
        for (let path of trails) {
            if (trail[path]) return true;  // Return true if any trail validates to true
        }
        return false;
    }

    // Validate function series step by step
    validateFunctionSeries(functionSeries) {
        for (let fn of functionSeries) {
            const result = fn();
            const navigationAction = this.navigationMap[result];
            if (navigationAction === RuleParser.NAVIGATION_CONTROLLER.HALT) {
                return false; // Halt validation
            }
        }
        return true; // All functions passed
    }
}

module.exports = {
    RuleParser
}

/*
const ruleset = {
    INFO: { ANY: true },
    DEBUG: { ANY: true },
    WARNING: { MINOR: false, MAJOR: true, CRITICAL: true },
    ERROR: { MINOR: false, MAJOR: true, CRITICAL: true, FATAL: true }
};

const wildcardMap = {
    'ANY': {
        represents: ['MINOR', 'MAJOR', 'CRITICAL', 'FATAL'],
        atRuleIndex: 1,
        result: true
    }
};

const ruleIndexruleMap = {
    0: { allowValues: ['INFO', 'DEBUG', 'WARNING', 'ERROR'] }
};

const validator = new RuleParser(ruleset, wildcardMap, ruleIndexruleMap);

console.log(validator.validate('ERROR.MINOR')); // false
console.log(validator.validate('INFO.FATAL'));  // true
console.log(validator.validate('DEBUG.MAJOR')); // true
*/

