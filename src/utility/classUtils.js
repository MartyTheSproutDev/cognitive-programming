
/**
 * Function: validateSchema
 *
 * Description:
 * The `validateSchema` function is used to validate an input object (`schemaObj`) against a set of predefined rules
 * (`rules`) and, if valid, instantiate a specified schema class (`baseSchema`). This function is useful for ensuring
 * that an object adheres to certain structural and data requirements before being used in application logic.
 *
 * Parameters:
 * - schemaObj (Object): The object to be validated. This should contain properties that match those expected
 *   by the `rules` and the `baseSchema` class.
 * - baseSchema (Function): A constructor function representing the schema class to be instantiated if validation passes.
 *   This should be a class that can be instantiated with the `new` keyword and should accept `schemaObj` as its parameter.
 * - rules (Object): An object where keys are property names of `schemaObj` and values are either arrays of validation
 *   functions or single validation functions. Each validation function should take a single argument (the property value)
 *   and return a boolean indicating whether the value is valid.
 *
 * Returns:
 * - (Object): An object containing the following properties:
 *   - validationKey (Object): An object with two unique Symbol properties (`VALID` and `INVALID`) used to indicate the
 *     validation status.
 *   - isValid (Symbol): A Symbol that is set to either `VALID` or `INVALID` based on whether `schemaObj` passes all the
 *     validation rules.
 *   - payload (Object|null): If validation is successful (`isValid` is `VALID`), this will be an instance of `baseSchema`
 *     initialized with `schemaObj`. Otherwise, it will be `null`.
 *
 * Usage:
 * This function is typically used to ensure that configuration objects or data structures conform to expected formats
 * before they are utilized in the application. By validating objects early, the function helps prevent runtime errors
 * and enforces data integrity. It is particularly useful in scenarios where dynamic object construction or user-provided
 * configurations are involved.
 *
 * Example:
 * const schemaObj = { name: 'John Doe', age: 30, email: 'john.doe@example.com' };
 * const result = validateSchema(schemaObj, Schema, rules);
 * if (result.isValid === result.validationKey.VALID) {
 *     console.log("Schema is valid:", result.payload);
 * } else {
 *     console.error("Schema validation failed.");
 * }
 */


function validateSchema(schemaObj, baseSchema, rules = {}, requiredProps = []) {
    // Use Symbols for validation keys
    const VALID = Symbol('VALID');
    const INVALID = Symbol('INVALID');

    const validationResults = {
        validationKey: {
            VALID,
            INVALID
        },
        isValid: INVALID,
        payload: null
    };

    const propsToValidate = Object.keys(rules);

    //console.log(`Validating props ${propsToValidate} for some schema`);

    // Check if all properties exist in schemaObj
    const propExistInSchemaObject = (prop) => schemaObj[prop] !== undefined;
    const propsExist = propsToValidate.every(propExistInSchemaObject);

    if (!propsExist) {

        const schemaProps = Object.keys(schemaObj)
        const requiredPropsValidation = rProp => {

            const result = schemaProps.includes( rProp )
            if (!result) console.log(`Missing required property -> ${ rProp }`)
            return result
        }
        const requiredPropsFound = requiredProps.length === 0 ? true :
                requiredProps.every( requiredPropsValidation )

        if ( !requiredPropsFound ){
            console.warn("Some properties are missing in schema object.");
            return validationResults;
        }
    }

    let allPropsValid = true;

    for (const prop of propsToValidate) {
        const propRules = Array.isArray(rules[prop]) ? rules[prop] : (typeof rules[prop] === 'function' ? [rules[prop]] : []);

        const propIsValid = (ruleFunction) => {
            const ruleResult = ruleFunction(schemaObj[prop]);
            if (typeof ruleResult !== 'boolean') {
                console.warn(`Rule for property ${prop} did not return a boolean.`);
                return false;
            }
            return ruleResult;
        };

        const propValidationResult = propRules.every(propIsValid);
        if (!propValidationResult) {
            allPropsValid = false;
            break;
        }
    }

    if (allPropsValid) {
        if (typeof baseSchema === 'function') {  // Check if baseSchema is a constructor
            validationResults.isValid = VALID;
            validationResults.payload = new baseSchema(schemaObj);
        } else if( typeof baseSchema === 'object') {
            validationResults.payload = schemaObj
        } else {
            console.error("Provided baseSchema is not a valid constructor.");
        }
    }

    return validationResults;
}

module.exports = {
    validateSchema
}