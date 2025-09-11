// idUtils.js

const globalIdBank = {};

export function createID(length = 8, prefix = "T0", bankId = null, useAlphaNumeric = true) {
    const idBank = bankId === null ? globalIdBank : (globalIdBank[bankId] = globalIdBank[bankId] || {});
    const availableChars = useAlphaNumeric ? "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789" : "0123456789";

    let uniqueID;
    do {
        let randomStream = "";
        for (let i = 0; i < length; i++) {
            const randomIndex = Math.floor(Math.random() * availableChars.length);
            randomStream += availableChars[randomIndex];
        }
        uniqueID = `${prefix}${randomStream}`;
    } while (uniqueID in idBank);

    idBank[uniqueID] = true;
    return uniqueID;
}

module.exports = {
    createID
}