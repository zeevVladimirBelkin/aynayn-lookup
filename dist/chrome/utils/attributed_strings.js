/*
 &#x5E2;\&#x639; (Ayn\Ayn) Lookup -- a tools for transliteration of Arabic/Syriac text <br>to Hebrew writing system
and a convenience interface to on-line translation services/search engines.
<p>
Developed by Zeev Belkin ( https://zeevbelk.in ).<br>
© 2009, 2010, 2011, 2026 Ze'ev (Zeev, Vladimir) Belkin. All rights reserved.

 This file is a part of  &#x5E2;\&#x639; (Ayn\Ayn) Lookup and should  be used
 under the terms of the &#x5E2;\&#x639; (Ayn\Ayn) Lookup Source-Available License v3.0. See LICENSE.
 **/
class AttributedChar {
    constructor(char, attributes = {}) {
        if (typeof char !== "string" || Array.from(char).length !== 1) {
            throw new TypeError(
                "AttributedChar requires exactly one Unicode code point"
            );
        }

        if (
            attributes === null ||
            typeof attributes !== "object" ||
            Array.isArray(attributes)
        ) {
            throw new TypeError("attributes must be an object");
        }

        this.char = char;
        this.attributes = typeof attributes.clone === "function"
            ? attributes.clone()
            : { ...attributes };
    }

    getAttributes() {
        return this.attributes;
    }

    setAttributes(attributes) {
        if (
            attributes === null ||
            typeof attributes !== "object" ||
            Array.isArray(attributes)
        ) {
            throw new TypeError("attributes must be an object");
        }

        this.attributes = attributes;
        return this;
    }

    removeAttributes() {
        this.attributes = {};
        return this;
    }

    equals(other, compareAttributes = false) {
        if (!(other instanceof AttributedChar)) {
            return !compareAttributes && this.char === other;
        }

        if (this.char !== other.char) {
            return false;
        }

        if (!compareAttributes) {
            return true;
        }

        const a = this.attributes;
        const b = other.attributes;

        const aKeys = Object.keys(a);
        const bKeys = Object.keys(b);

        return (
            aKeys.length === bKeys.length &&
            aKeys.every(key =>
                Object.hasOwn(b, key) &&
                Object.is(a[key], b[key])
            )
        );
    }

    getAttribute(name) {
        return this.attributes[name];
    }

    setAttribute(name, value) {
        this.attributes[name] = value;
        return this;
    }

    appendStringAttribute(name, value) {
        this.setAttribute(
            name,
            (this.getAttribute(name) || "") + value
        );
        return this;
    }

    removeAttribute(name) {
        delete this.attributes[name];
        return this;
    }

    hasAttribute(name) {
        return Object.hasOwn(this.attributes, name);
    }

    clone() {
        return new AttributedChar(
            this.char,
            this.attributes
        );
    }

    toString() {
        return this.char;
    }

    valueOf() {
        return this.char;
    }

    [Symbol.toPrimitive]() {
        return this.char;
    }
}


class AttributedString {
    constructor(value = "") {
        if (typeof value === "string") {
            this.chars = Array.from(
                value,
                char => new AttributedChar(char)
            );
            return;
        }

        if (Array.isArray(value)) {
            if (!value.every(char => char instanceof AttributedChar)) {
                throw new TypeError(
                    "Array elements must be AttributedChar instances"
                );
            }

            // Copy the array itself, but keep the AttributedChar instances.
            this.chars = [...value];
            return;
        }

        if (value instanceof AttributedString) {
            this.chars = value.chars.map(char => char.clone());
            return;
        }

        throw new TypeError(
            "AttributedString expects a string, AttributedChar[], or AttributedString"
        );
    }

    get length() {
        return this.chars.length;
    }

    at(index) {
        return ((index<this.chars.length) && index>=0)?this.chars.at(index):undefined;
    }

    get first() {
        return this.at(0)
    }

    find(callback, thisArg = undefined) {
        return this.chars.find(callback, thisArg);
    }


    charAt(index) {
        return this.chars[index] ?? "";
    }

    getAttribute(index, name) {
        return this.#getChar(index).getAttribute(name);
    }

    setAttribute(index, name, value) {
        this.#getChar(index).setAttribute(name, value);
        return this;
    }

    removeAttribute(index, name) {
        this.#getChar(index).removeAttribute(name);
        return this;
    }

    hasAttribute(index, name) {
        return this.#getChar(index).hasAttribute(name);
    }

    substring(start = 0, end = this.length) {
        start = this.#normalizeSubstringIndex(start);
        end = this.#normalizeSubstringIndex(end);

        if (start > end) {
            [start, end] = [end, start];
        }

        return new AttributedString(
            this.chars
                .slice(start, end)
                .map(char => char.clone())
        );
    }

    slice(start = 0, end = this.length) {
        return new AttributedString(
            this.chars
                .slice(start, end)
                .map(char => char.clone())
        );
    }

    clone() {
        return new AttributedString(this);
    }

    toString() {
        return this.chars.join("");
    }

    valueOf() {
        return this.toString();
    }

    [Symbol.toPrimitive]() {
        return this.toString();
    }

    *[Symbol.iterator]() {
        yield* this.chars;
    }

    #getChar(index) {
        if (
            !Number.isInteger(index) ||
            index < 0 ||
            index >= this.length
        ) {
            throw new RangeError("Character index out of range");
        }

        return this.chars[index];
    }

    #normalizeSubstringIndex(index) {
        index = Number(index);

        if (Number.isNaN(index) || index < 0) {
            return 0;
        }

        index = Math.trunc(index);

        return Math.min(index, this.length);
    }
}

export {
    AttributedString, AttributedChar
}
