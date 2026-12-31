// Display names for the dataset's own topics. Topics not listed keep their original name.
export const RENAME = {
  'Array': 'Arrays', 'String': 'Strings', 'Hash Table': 'Hashing', 'Heap (Priority Queue)': 'Heap / Priority Queue',
  'Tree': 'Trees', 'Binary Tree': 'Binary Trees', 'Binary Search Tree': 'Binary Search Trees', 'Graph Theory': 'Graphs',
};
export const MAIN_PATTERNS = ['Arrays', 'Strings', 'Hashing', 'Binary Search', 'Two Pointers', 'Sliding Window', 'Prefix Sum',
  'Linked List', 'Stack', 'Queue', 'Recursion', 'Backtracking', 'Trees', 'Binary Trees', 'Binary Search Trees',
  'Heap / Priority Queue', 'Graphs', 'Dynamic Programming', 'Greedy', 'Bit Manipulation', 'Matrix', 'Sorting', 'Intervals'];

// Patterns the dataset has no tag for, or tags too narrowly. Stored with source = 'curated'.
export function curatedTopics(title, topics) {
  const has = (...names) => names.some(n => topics.includes(n));
  const out = [];
  if (/interval|meeting room|my calendar|employee free time|arrows to burst/i.test(title) || title === 'Car Pooling') out.push('Intervals');
  // Grid and union-find traversals such as Number of Islands lack the "Graph Theory" tag
  if (has('Topological Sort', 'Shortest Path') ||
      (has('Depth-First Search', 'Breadth-First Search') && has('Matrix', 'Union-Find') && !has('Tree'))) out.push('Graphs');
  if (!topics.length) out.push('No topic listed');
  return out;
}
