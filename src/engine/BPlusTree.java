package engine;

import java.util.*;

public class BPlusTree {
    private static final int ORDER = 50;
    private static final int MIN_KEYS = (int) Math.ceil(ORDER / 2.0);

    private Node root;
    private final String tableName;
    private int recordCount = 0;

    public BPlusTree(String tableName) {
        this.tableName = tableName;
    }

    /** Base node for internal and leaf nodes. */
    private static abstract class Node {
        final List<Integer> keys = new ArrayList<>();

        abstract LeafNode findLeafNode(int key);
    }

    /** Leaf node holds actual values. */
    private static final class LeafNode extends Node {
        final List<Object> values = new ArrayList<>();
        LeafNode next;

        @Override
        LeafNode findLeafNode(int key) {
            return this;
        }
    }

    /** Internal node routes to child nodes. */
    private static final class InternalNode extends Node {
        final List<Node> children = new ArrayList<>();

        @Override
        LeafNode findLeafNode(int key) {
            int idx = Collections.binarySearch(keys, key);
            int childIndex = idx >= 0 ? idx + 1 : -idx - 1;
            return children.get(childIndex).findLeafNode(key);
        }
    }

    private Node findParent(Node current, Node child) {
        if (current instanceof LeafNode)
            return null;
        InternalNode internal = (InternalNode) current;
        for (Node node : internal.children) {
            if (node == child)
                return current;
            Node parent = findParent(node, child);
            if (parent != null)
                return parent;
        }
        return null;
    }

    /**
     * Insert or update a key with the provided value.
     */
    public void insert(int key, Map<String, Object> value) {
        if (root == null)
            root = new LeafNode();
        LeafNode leaf = root.findLeafNode(key);
        int pos = Collections.binarySearch(leaf.keys, key);
        if (pos >= 0) { // Update case
            leaf.values.set(pos, value);
        } else {
            pos = -pos - 1;
            leaf.keys.add(pos, key);
            leaf.values.add(pos, value);
            recordCount++;
            if (leaf.keys.size() > ORDER)
                splitLeaf(leaf);
        }
    }

    private void splitLeaf(LeafNode leaf) {
        int mid = leaf.keys.size() / 2;
        LeafNode rightNode = new LeafNode();

        rightNode.keys.addAll(leaf.keys.subList(mid, leaf.keys.size()));
        rightNode.values.addAll(leaf.values.subList(mid, leaf.values.size()));

        leaf.keys.subList(mid, leaf.keys.size()).clear();
        leaf.values.subList(mid, leaf.values.size()).clear();

        rightNode.next = leaf.next;
        leaf.next = rightNode;

        if (root == leaf) {
            InternalNode newRoot = new InternalNode();
            newRoot.keys.add(rightNode.keys.get(0));
            newRoot.children.add(leaf);
            newRoot.children.add(rightNode);
            root = newRoot;
        } else {
            // update parent
            InternalNode parent = (InternalNode) findParent(root, leaf);
            insertChild(parent, rightNode.keys.get(0), rightNode);
        }
    }

    @SuppressWarnings("unchecked")
    public Map<String, Object> get(int key) {
        if (root == null)
            return null;
        LeafNode leaf = root.findLeafNode(key);
        int idx = Collections.binarySearch(leaf.keys, key);
        return idx >= 0 ? (Map<String, Object>) leaf.values.get(idx) : null;
    }

    public void update(int key, Map<String, Object> newValue) {
        insert(key, newValue);
    }

    public boolean contains(int key) {
        return get(key) != null;
    }

    public void delete(int key) {
        if (root == null)
            return;
        LeafNode leaf = root.findLeafNode(key);
        int idx = Collections.binarySearch(leaf.keys, key);
        if (idx >= 0) {
            leaf.keys.remove(idx);
            leaf.values.remove(idx);
            recordCount--;
            rebalance(leaf);
        }
    }

    private void insertChild(InternalNode parent, int key, Node child) {
        int pos = Collections.binarySearch(parent.keys, key);
        if (pos >= 0)
            parent.children.set(pos + 1, child);
        else {
            pos = -pos - 1;
            parent.keys.add(pos, key);
            parent.children.add(pos + 1, child);
        }
        if (parent.keys.size() > ORDER)
            splitInternal(parent);
    }

    private void splitInternal(InternalNode node) {
        int mid = node.keys.size() / 2;
        InternalNode rightNode = new InternalNode();
        rightNode.keys.addAll(node.keys.subList(mid + 1, node.keys.size()));
        rightNode.children.addAll(node.children.subList(mid + 1, node.children.size()));
        int middleKey = node.keys.get(mid);

        node.keys.subList(mid, node.keys.size()).clear();
        node.children.subList(mid + 1, node.children.size()).clear();

        if (root == node) {
            InternalNode newRoot = new InternalNode();
            newRoot.keys.add(middleKey);
            newRoot.children.add(node);
            newRoot.children.add(rightNode);
            root = newRoot;
        } else {
            InternalNode parent = (InternalNode) findParent(root, node);
            insertChild(parent, middleKey, rightNode);
        }
    }

    private void rebalance(Node node) {
        if (node == root) {
            if (node instanceof InternalNode && ((InternalNode) node).children.size() == 1)
                root = ((InternalNode) node).children.get(0);
            return;
        }

        InternalNode parent = (InternalNode) findParent(root, node);
        int index = parent.children.indexOf(node);
        Node leftSibling = index > 0 ? parent.children.get(index - 1) : null;
        Node rightSibling = index < parent.children.size() - 1 ? parent.children.get(index + 1) : null;

        if (node instanceof LeafNode) {
            rebalanceLeaf((LeafNode) node, parent, index, leftSibling, rightSibling);
        } else if (node instanceof InternalNode) {
            rebalanceInternal((InternalNode) node, parent, index, leftSibling, rightSibling);
        }
    }

    private void rebalanceLeaf(LeafNode leaf, InternalNode parent, int index, Node leftSibling, Node rightSibling) {
        if (leftSibling instanceof LeafNode && ((LeafNode) leftSibling).keys.size() > MIN_KEYS) {
            LeafNode left = (LeafNode) leftSibling;
            leaf.keys.add(0, left.keys.remove(left.keys.size() - 1));
            leaf.values.add(0, left.values.remove(left.values.size() - 1));
            parent.keys.set(index - 1, leaf.keys.get(0));
            return;
        }

        if (rightSibling instanceof LeafNode && ((LeafNode) rightSibling).keys.size() > MIN_KEYS) {
            LeafNode right = (LeafNode) rightSibling;
            leaf.keys.add(right.keys.remove(0));
            leaf.values.add(right.values.remove(0));
            parent.keys.set(index, right.keys.get(0));
            return;
        }

        if (leftSibling instanceof LeafNode) {
            LeafNode left = (LeafNode) leftSibling;
            left.keys.addAll(leaf.keys);
            left.values.addAll(leaf.values);
            left.next = leaf.next;
            parent.children.remove(leaf);
            parent.keys.remove(index - 1);
        } else if (rightSibling instanceof LeafNode) {
            LeafNode right = (LeafNode) rightSibling;
            leaf.keys.addAll(right.keys);
            leaf.values.addAll(right.values);
            leaf.next = right.next;
            parent.children.remove(right);
            parent.keys.remove(index);
        }

        if (parent.keys.size() < MIN_KEYS)
            rebalance(parent);
    }

    private void rebalanceInternal(InternalNode internal, InternalNode parent, int index, Node leftSibling,
            Node rightSibling) {
        if (leftSibling instanceof InternalNode && ((InternalNode) leftSibling).keys.size() > MIN_KEYS) {
            InternalNode left = (InternalNode) leftSibling;
            int keyFromParent = parent.keys.get(index - 1);
            int keyFromLeft = left.keys.remove(left.keys.size() - 1);
            Node childFromLeft = left.children.remove(left.children.size() - 1);

            internal.keys.add(0, keyFromParent);
            internal.children.add(0, childFromLeft);
            parent.keys.set(index - 1, keyFromLeft);
            return;
        }

        if (rightSibling instanceof InternalNode && ((InternalNode) rightSibling).keys.size() > MIN_KEYS) {
            InternalNode right = (InternalNode) rightSibling;
            int keyFromParent = parent.keys.get(index);
            int keyFromRight = right.keys.remove(0);
            Node childFromRight = right.children.remove(0);

            internal.keys.add(keyFromParent);
            internal.children.add(childFromRight);
            parent.keys.set(index, keyFromRight);
            return;
        }

        if (leftSibling instanceof InternalNode) {
            InternalNode left = (InternalNode) leftSibling;
            int keyFromParent = parent.keys.remove(index - 1);
            left.keys.add(keyFromParent);
            left.keys.addAll(internal.keys);
            left.children.addAll(internal.children);
            parent.children.remove(internal);
        } else if (rightSibling instanceof InternalNode) {
            InternalNode right = (InternalNode) rightSibling;
            int keyFromParent = parent.keys.remove(index);
            internal.keys.add(keyFromParent);
            internal.keys.addAll(right.keys);
            internal.children.addAll(right.children);
            parent.children.remove(right);
        }

        if (parent.keys.size() < MIN_KEYS)
            rebalance(parent);
    }

    public String getTableName() {
        return tableName;
    }

    public int size() {
        return recordCount;
    }

    /**
     * Gets the leftmost leaf node.
     */
    private LeafNode getLeftmostLeaf() {
        if (root == null)
            return null;
        Node current = root;
        while (current instanceof InternalNode) {
            InternalNode internal = (InternalNode) current;
            current = internal.children.get(0);
        }
        return (LeafNode) current;
    }

    /**
     * Returns all records.
     */
    @SuppressWarnings("unchecked")
    public List<Map<String, Object>> getAllRecords() {
        List<Map<String, Object>> allRecords = new ArrayList<>();

        LeafNode leaf = getLeftmostLeaf();
        while (leaf != null) {
            for (int i = 0; i < leaf.values.size(); i++) {
                Map<String, Object> record = (Map<String, Object>) leaf.values.get(i);
                allRecords.add(record);
            }
            leaf = leaf.next;
        }

        return allRecords;
    }
}