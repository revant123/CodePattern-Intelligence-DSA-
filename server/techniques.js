// Interview techniques the dataset has no tag for, as short study lists of LeetCode slugs. Stored with source = 'curated'.
// Based on the question lists in a public set of notes on 16 coding patterns
// (github.com/Chanda-Abdul/Several-Coding-Patterns-for-Solving-Data-Structures-and-Algorithms-Problems-during-Interviews), then checked by hand:
// links to a different problem, or to one usually solved another way, were left out.
export const TECHNIQUES = {
  'Fast and Slow Pointers': ['linked-list-cycle', 'linked-list-cycle-ii', 'happy-number', 'middle-of-the-linked-list', 'palindrome-linked-list', 'reorder-list', 'circular-array-loop', 'find-the-duplicate-number'],
  'Cyclic Sort': ['missing-number', 'find-all-numbers-disappeared-in-an-array', 'find-the-duplicate-number', 'find-all-duplicates-in-an-array', 'set-mismatch', 'first-missing-positive'],
  'In-place Linked List Reversal': ['reverse-linked-list', 'reverse-linked-list-ii', 'reverse-nodes-in-k-group', 'rotate-list', 'palindrome-linked-list', 'reorder-list'],
  'Tree Level Order (BFS)': ['binary-tree-level-order-traversal', 'binary-tree-level-order-traversal-ii', 'binary-tree-zigzag-level-order-traversal', 'average-of-levels-in-binary-tree', 'maximum-level-sum-of-a-binary-tree',
    'minimum-depth-of-binary-tree', 'maximum-depth-of-binary-tree', 'populating-next-right-pointers-in-each-node', 'populating-next-right-pointers-in-each-node-ii', 'binary-tree-right-side-view'],
  'Tree Paths (DFS)': ['path-sum', 'path-sum-ii', 'path-sum-iii', 'binary-tree-paths', 'sum-root-to-leaf-numbers', 'diameter-of-binary-tree', 'binary-tree-maximum-path-sum'],
  'Two Heaps': ['find-median-from-data-stream', 'sliding-window-median', 'ipo', 'find-right-interval'],
  'Subsets and Permutations': ['subsets', 'subsets-ii', 'permutations', 'letter-case-permutation', 'generate-parentheses', 'generalized-abbreviation', 'different-ways-to-add-parentheses', 'unique-binary-search-trees-ii'],
  'Modified Binary Search': ['binary-search', 'search-insert-position', 'find-smallest-letter-greater-than-target', 'find-first-and-last-position-of-element-in-sorted-array', 'search-in-a-sorted-array-of-unknown-size',
    'search-in-rotated-sorted-array', 'search-in-rotated-sorted-array-ii', 'find-minimum-in-rotated-sorted-array', 'find-minimum-in-rotated-sorted-array-ii', 'peak-index-in-a-mountain-array', 'find-in-mountain-array'],
  'Bitwise XOR': ['single-number', 'single-number-iii', 'complement-of-base-10-integer', 'flipping-an-image', 'missing-number'],
  'Top K Elements': ['kth-largest-element-in-an-array', 'k-closest-points-to-origin', 'minimum-cost-to-connect-sticks', 'top-k-frequent-elements', 'sort-characters-by-frequency', 'kth-largest-element-in-a-stream',
    'find-k-closest-elements', 'least-number-of-unique-integers-after-k-removals', 'reorganize-string', 'rearrange-string-k-distance-apart', 'task-scheduler', 'maximum-frequency-stack'],
  'K-way Merge': ['merge-k-sorted-lists', 'kth-smallest-element-in-a-sorted-matrix', 'smallest-range-covering-elements-from-k-lists', 'find-k-pairs-with-smallest-sums'],
  'Knapsack DP': ['partition-equal-subset-sum', 'target-sum', 'coin-change', 'coin-change-ii'],
  'Fibonacci-style DP': ['fibonacci-number', 'climbing-stairs', 'min-cost-climbing-stairs', 'house-robber'],
  'Palindrome DP': ['longest-palindromic-subsequence', 'longest-palindromic-substring', 'palindromic-substrings', 'minimum-insertion-steps-to-make-a-string-palindrome', 'valid-palindrome-iii', 'palindrome-partitioning-ii'],
  'Two-string DP': ['longest-common-subsequence', 'shortest-common-supersequence', 'edit-distance', 'interleaving-string', 'delete-operation-for-two-strings', 'distinct-subsequences'],
};
export const techniquesOf = slug => Object.keys(TECHNIQUES).filter(t => TECHNIQUES[t].includes(slug));
