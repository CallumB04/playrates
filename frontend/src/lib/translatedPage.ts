/* A browser translating the page swaps each piece of text for its own <font>
   elements. React still holds the text it made, and the next time it puts
   something beside it or takes it away, the browser throws and the whole page
   is lost to the error screen. React leaves this to the site:
   https://github.com/facebook/react/issues/11538 */

/** The translator's element around `node`, if it now stands in `parent`
 *  where the node did. */
const wrapperIn = (parent: Node, node: Node): Node | null => {
    let at = node.parentNode;
    while (at && at.nodeName === "FONT") {
        if (at.parentNode === parent) return at;
        at = at.parentNode;
    }
    return null;
};

/** Lets React carry on in a page whose text has been moved. At worst a word
 *  is out of place, where before there was no page. */
export const surviveTranslation = (proto: Node = Node.prototype): void => {
    const { insertBefore, removeChild } = proto;

    proto.insertBefore = function <T extends Node>(
        this: Node,
        node: T,
        before: Node | null
    ): T {
        const here =
            !before || before.parentNode === this
                ? before
                : wrapperIn(this, before);
        return insertBefore.call(this, node, here) as T;
    };

    proto.removeChild = function <T extends Node>(this: Node, child: T): T {
        if (child.parentNode === this)
            return removeChild.call(this, child) as T;
        const wrapper = wrapperIn(this, child);
        if (wrapper) removeChild.call(this, wrapper);
        return child;
    };
};
