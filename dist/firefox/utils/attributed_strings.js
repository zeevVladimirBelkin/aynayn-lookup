/*
SPDX-License-Identifier: CPAL-1.0

The contents of this file are subject to the Common Public Attribution
License Version 1.0 (the “License”); you may not use this file except in
compliance with the License. You may obtain a copy of the License at
https://opensource.org/license/CPAL-1.0. The License is based on the Mozilla
Public License Version 1.1 but Sections 14 and 15 have been added to cover
use of software over a computer network and provide for limited attribution
for the Original Developer.
In addition, Exhibit A has been modified to be consistent with Exhibit B.

Software distributed under the License is distributed on an “AS IS” basis,
WITHOUT WARRANTY OF ANY KIND, either express or implied. See the License for
the specific language governing rights and limitations under the License.

The Original Code is AynAyn Lookup.
The Initial Developer of the Original Code is Zeev Belkin. All portions of
the code written by Zeev Belkin are Copyright (c) 2009, 2010, 2011, 2026
Zeev Belkin. All Rights Reserved.
*/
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
