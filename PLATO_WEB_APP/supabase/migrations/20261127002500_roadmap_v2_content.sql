-- Roadmap v2 content: subtopics for Software engineering, three new
-- roadmaps (AI/ML engineer, Cloud engineer, DevOps engineer), their topics,
-- check questions and the skill badge catalogue.
-- Questions are an AI-drafted starter set (source = ai_generated), flagged
-- for admin review. To change content later, add a new migration.

update public.roadmap_lessons set subtopics = array['Big-O, Big-Ω and Big-Θ', 'Best, average and worst case', 'Space complexity and the call stack', 'Amortised analysis (dynamic arrays)']::text[] where topic_id = 'dsa.complexity';

update public.roadmap_lessons set subtopics = array['Traversal, insertion and deletion', 'Prefix sums', 'Kadane''s algorithm', 'String manipulation and StringBuilder', 'Matrix traversal']::text[] where topic_id = 'dsa.arrays';

update public.roadmap_lessons set subtopics = array['Hash functions and collisions', 'HashMap and HashSet APIs', 'Frequency counting', 'Two-sum style lookups', 'Grouping (anagrams)']::text[] where topic_id = 'dsa.hashing';

update public.roadmap_lessons set subtopics = array['Base case and recursive case', 'Recursion trees', 'Backtracking template', 'Permutations and subsets', 'N-Queens and Sudoku']::text[] where topic_id = 'dsa.recursion';

update public.roadmap_lessons set subtopics = array['Singly and doubly linked lists', 'Reversal', 'Slow and fast pointers', 'Merging sorted lists', 'Dummy head technique']::text[] where topic_id = 'dsa.linked_lists';

update public.roadmap_lessons set subtopics = array['Stack and queue operations', 'Bracket matching', 'Monotonic stack', 'Deque and sliding-window maximum', 'Implement a queue with stacks']::text[] where topic_id = 'dsa.stacks_queues';

update public.roadmap_lessons set subtopics = array['Bubble, insertion and selection sort', 'Merge sort and quicksort', 'Counting sort', 'Binary search and its variants', 'Binary search on the answer']::text[] where topic_id = 'dsa.sorting_searching';

update public.roadmap_lessons set subtopics = array['Opposite-end pointers', 'Fast and slow pointers', 'Fixed-size sliding window', 'Variable-size sliding window', 'Window plus hash map']::text[] where topic_id = 'dsa.two_pointers';

update public.roadmap_lessons set subtopics = array['Tree traversals (DFS and BFS)', 'Height, diameter and balance', 'BST insert, search and delete', 'Lowest common ancestor', 'Serialise and deserialise']::text[] where topic_id = 'dsa.trees';

update public.roadmap_lessons set subtopics = array['Min-heap and max-heap', 'Heapify and heap sort', 'Top-k elements', 'Merge k sorted lists', 'Median of a stream']::text[] where topic_id = 'dsa.heaps';

update public.roadmap_lessons set subtopics = array['Adjacency list and matrix', 'BFS and DFS', 'Cycle detection', 'Topological sort', 'Dijkstra''s algorithm', 'Union-find']::text[] where topic_id = 'dsa.graphs';

update public.roadmap_lessons set subtopics = array['Memoisation vs tabulation', '1D DP (climbing stairs, house robber)', 'Knapsack', 'Longest common subsequence', 'DP on grids']::text[] where topic_id = 'dsa.dp';

update public.roadmap_lessons set subtopics = array['Classes and objects', 'Encapsulation and abstraction', 'Inheritance and interfaces', 'Overloading vs overriding', 'SOLID principles']::text[] where topic_id = 'cs.oop';

update public.roadmap_lessons set subtopics = array['Processes and threads', 'CPU scheduling', 'Deadlocks', 'Paging and virtual memory', 'Synchronisation: mutex and semaphore']::text[] where topic_id = 'cs.os';

update public.roadmap_lessons set subtopics = array['ER model and keys', 'SQL: joins, GROUP BY, subqueries', 'Normalisation (1NF to BCNF)', 'Transactions and ACID', 'Indexing']::text[] where topic_id = 'cs.dbms';

update public.roadmap_lessons set subtopics = array['OSI and TCP/IP models', 'TCP vs UDP', 'IP addressing and subnets', 'DNS and HTTP/HTTPS', 'What happens when you open a URL']::text[] where topic_id = 'cs.networks';

update public.roadmap_lessons set subtopics = array['Percentages', 'Profit and loss', 'Ratio and proportion', 'Time, speed and distance', 'Time and work', 'Permutations and probability']::text[] where topic_id = 'apt.quant';

update public.roadmap_lessons set subtopics = array['Number and letter series', 'Syllogisms', 'Blood relations', 'Seating arrangement', 'Coding–decoding']::text[] where topic_id = 'apt.logical';

update public.roadmap_lessons set subtopics = array['Synonyms and antonyms', 'Sentence correction', 'Reading comprehension', 'Para jumbles']::text[] where topic_id = 'apt.verbal';

update public.roadmap_lessons set subtopics = array['One-page layout', 'Action verbs and impact numbers', 'Projects section', 'GitHub and LinkedIn links']::text[] where topic_id = 'career.resume';

update public.roadmap_lessons set subtopics = array['Tell me about yourself', 'STAR stories', 'Strengths and weaknesses', 'Why this company', 'Questions to ask']::text[] where topic_id = 'career.hr';

update public.roadmap_lessons set subtopics = array['Requirements and estimates', 'Load balancing', 'Caching', 'SQL vs NoSQL', 'Design a URL shortener']::text[] where topic_id = 'cs.system_design';

update public.roadmap_lessons set is_optional = true where topic_id = 'cs.system_design';

insert into public.topics (id, parent_id, domain, name, description) values
  ('python', null, 'tech', 'Python', 'Python programming.'),
  ('math', null, 'tech', 'Mathematics for ML', 'Linear algebra, probability and statistics.'),
  ('ml', null, 'tech', 'Machine learning', 'Classical machine learning and MLOps.'),
  ('dl', null, 'tech', 'Deep learning', 'Neural networks, vision, language and LLMs.'),
  ('os', null, 'tech', 'Linux and shell', 'Working on Linux systems.'),
  ('devops', null, 'tech', 'DevOps', 'Version control, CI/CD, containers, infrastructure and operations.'),
  ('cloud', null, 'tech', 'Cloud', 'Cloud computing services and architecture.');

insert into public.topics (id, parent_id, domain, name) values
  ('python.basics', 'python', 'tech', 'Python for data and automation'),
  ('math.linear_algebra', 'math', 'tech', 'Linear algebra for ML'),
  ('math.probability_stats', 'math', 'tech', 'Probability and statistics'),
  ('ml.numpy_pandas', 'ml', 'tech', 'NumPy and pandas'),
  ('ml.supervised', 'ml', 'tech', 'Supervised learning'),
  ('ml.evaluation', 'ml', 'tech', 'Model evaluation and overfitting'),
  ('ml.unsupervised', 'ml', 'tech', 'Unsupervised learning'),
  ('ml.feature_engineering', 'ml', 'tech', 'Feature engineering'),
  ('dl.neural_networks', 'dl', 'tech', 'Neural networks'),
  ('dl.cnn', 'dl', 'tech', 'Computer vision with CNNs'),
  ('dl.nlp_transformers', 'dl', 'tech', 'NLP and transformers'),
  ('ml.mlops', 'ml', 'tech', 'Deploying ML (MLOps basics)'),
  ('dl.llm_apps', 'dl', 'tech', 'Building with LLMs'),
  ('os.linux', 'os', 'tech', 'Linux basics'),
  ('os.shell', 'os', 'tech', 'Shell scripting (Bash)'),
  ('devops.git', 'devops', 'tech', 'Git and version control'),
  ('devops.ci_cd', 'devops', 'tech', 'CI/CD pipelines'),
  ('devops.containers', 'devops', 'tech', 'Docker and containers'),
  ('devops.kubernetes', 'devops', 'tech', 'Kubernetes'),
  ('devops.iac', 'devops', 'tech', 'Infrastructure as code (Terraform)'),
  ('devops.observability', 'devops', 'tech', 'Monitoring and observability'),
  ('devops.config_mgmt', 'devops', 'tech', 'Configuration management (Ansible)'),
  ('devops.security', 'devops', 'tech', 'DevSecOps basics'),
  ('cloud.concepts', 'cloud', 'tech', 'Cloud computing concepts'),
  ('cloud.compute', 'cloud', 'tech', 'Compute: VMs and autoscaling'),
  ('cloud.storage', 'cloud', 'tech', 'Cloud storage'),
  ('cloud.databases', 'cloud', 'tech', 'Managed databases'),
  ('cloud.vpc', 'cloud', 'tech', 'Cloud networking (VPC)'),
  ('cloud.iam', 'cloud', 'tech', 'Identity and access management'),
  ('cloud.serverless', 'cloud', 'tech', 'Serverless'),
  ('cloud.monitoring', 'cloud', 'tech', 'Cloud monitoring and cost'),
  ('cloud.high_availability', 'cloud', 'tech', 'High availability and disaster recovery');

insert into public.roadmaps (slug, domain, title, description, is_published) values ('ai-ml-engineer', 'tech', 'AI/ML engineer', 'Python, the maths behind models, classical ML, deep learning and shipping models to production.', true);

insert into public.roadmap_milestones (roadmap_id, position, title, description)
select r.id, v.pos, v.title, v.description from public.roadmaps r, (values
  (1, 'Programming and maths', 'The foundations every model is built on.'),
  (2, 'Working with data', 'Load, clean and query data before modelling.'),
  (3, 'Machine learning', 'Classical models and how to judge them honestly.'),
  (4, 'Deep learning', 'Neural networks for vision and language.'),
  (5, 'Shipping ML', 'From notebook to a product people use.'),
  (6, 'Interview readiness', 'Turn your preparation into offers.')
) as v(pos, title, description) where r.slug = 'ai-ml-engineer';

insert into public.roadmap_lessons (milestone_id, position, topic_id, title, summary, key_points, resources, est_minutes, subtopics, is_optional)
select m.id, 1, 'python.basics', 'Python for data and automation', 'Python is the default language for ML, data and automation. Learn the core language well before reaching for libraries.', array['Lists, dicts, sets and tuples cover most data handling.', 'Comprehensions are concise and fast for building collections.', 'Functions, modules and virtual environments keep code organised.', 'Read errors carefully: tracebacks show exactly where things broke.']::text[], '[{"title": "Official Python tutorial", "url": "https://docs.python.org/3/tutorial/"}]'::jsonb, 60, array['Data types and control flow', 'Lists, dicts, sets, tuples', 'Functions and modules', 'Comprehensions', 'Files and exceptions', 'Virtual environments and pip']::text[], false from public.roadmap_milestones m join public.roadmaps r on r.id = m.roadmap_id and r.slug = 'ai-ml-engineer' and m.position = 1;

insert into public.roadmap_lessons (milestone_id, position, topic_id, title, summary, key_points, resources, est_minutes, subtopics, is_optional)
select m.id, 2, 'math.linear_algebra', 'Linear algebra for ML', 'Data in ML is vectors and matrices. Linear algebra explains how models transform data and why some operations are fast.', array['A dataset is a matrix: rows are samples, columns are features.', 'Matrix multiplication of (m×n)(n×p) gives (m×p).', 'Dot products measure similarity between vectors.', 'Eigenvectors and PCA find the directions of most variance.']::text[], '[{"title": "3Blue1Brown: Essence of linear algebra", "url": "https://www.3blue1brown.com/topics/linear-algebra"}]'::jsonb, 75, array['Vectors and matrices', 'Dot product and norms', 'Matrix multiplication', 'Transpose and inverse', 'Eigenvalues and eigenvectors']::text[], false from public.roadmap_milestones m join public.roadmaps r on r.id = m.roadmap_id and r.slug = 'ai-ml-engineer' and m.position = 1;

insert into public.roadmap_lessons (milestone_id, position, topic_id, title, summary, key_points, resources, est_minutes, subtopics, is_optional)
select m.id, 3, 'math.probability_stats', 'Probability and statistics', 'Models make predictions under uncertainty. Probability and statistics let you reason about data, noise and model results.', array['Mean is sensitive to outliers; the median is not.', 'Independent events: P(A and B) = P(A) × P(B).', 'Bayes'' theorem updates beliefs with evidence.', 'Correlation does not imply causation.']::text[], '[{"title": "Seeing Theory (visual probability)", "url": "https://seeing-theory.brown.edu/"}]'::jsonb, 60, array['Mean, median, variance, standard deviation', 'Probability rules', 'Conditional probability and Bayes', 'Common distributions', 'Hypothesis testing basics']::text[], false from public.roadmap_milestones m join public.roadmaps r on r.id = m.roadmap_id and r.slug = 'ai-ml-engineer' and m.position = 1;

insert into public.roadmap_lessons (milestone_id, position, topic_id, title, summary, key_points, resources, est_minutes, subtopics, is_optional)
select m.id, 1, 'ml.numpy_pandas', 'NumPy and pandas', 'NumPy gives fast arrays and pandas gives labelled tables. Almost every ML project starts by loading and cleaning data with them.', array['Vectorised NumPy operations beat Python loops by a wide margin.', 'A pandas DataFrame is a table; a Series is one column.', 'Handle missing values deliberately: drop, fill or flag.', 'groupby + agg summarises data by category.']::text[], '[{"title": "NumPy for beginners", "url": "https://numpy.org/doc/stable/user/absolute_beginners.html"}, {"title": "10 minutes to pandas", "url": "https://pandas.pydata.org/docs/user_guide/10min.html"}]'::jsonb, 60, array['NumPy arrays and broadcasting', 'DataFrames and Series', 'Selecting with loc and iloc', 'Missing values', 'groupby, merge and pivot']::text[], false from public.roadmap_milestones m join public.roadmaps r on r.id = m.roadmap_id and r.slug = 'ai-ml-engineer' and m.position = 2;

insert into public.roadmap_lessons (milestone_id, position, topic_id, title, summary, key_points, resources, est_minutes, subtopics, is_optional)
select m.id, 2, s.topic_id, s.title, s.summary, s.key_points, s.resources, s.est_minutes, s.subtopics, false from public.roadmap_milestones m join public.roadmaps r on r.id = m.roadmap_id and r.slug = 'ai-ml-engineer' and m.position = 2
cross join lateral (select l.* from public.roadmap_lessons l join public.roadmap_milestones m2 on m2.id = l.milestone_id
  join public.roadmaps r2 on r2.id = m2.roadmap_id and r2.slug = 'software-engineering' where l.topic_id = 'cs.dbms') s;

insert into public.roadmap_lessons (milestone_id, position, topic_id, title, summary, key_points, resources, est_minutes, subtopics, is_optional)
select m.id, 1, 'ml.supervised', 'Supervised learning', 'Supervised learning fits a model to labelled examples. Regression predicts numbers; classification predicts categories.', array['Linear regression predicts a continuous value.', 'Logistic regression is a classification model despite its name.', 'Decision trees and random forests handle non-linear patterns.', 'Always split data into training and test sets.']::text[], '[{"title": "scikit-learn: supervised learning", "url": "https://scikit-learn.org/stable/supervised_learning.html"}]'::jsonb, 75, array['Linear regression', 'Logistic regression', 'k-nearest neighbours', 'Decision trees and random forests', 'Gradient boosting', 'Train/test split']::text[], false from public.roadmap_milestones m join public.roadmaps r on r.id = m.roadmap_id and r.slug = 'ai-ml-engineer' and m.position = 3;

insert into public.roadmap_lessons (milestone_id, position, topic_id, title, summary, key_points, resources, est_minutes, subtopics, is_optional)
select m.id, 2, 'ml.evaluation', 'Model evaluation and overfitting', 'A model is only as good as how you measure it. Pick metrics that fit the problem and watch for overfitting.', array['Overfitting: great on training data, poor on new data.', 'Accuracy misleads on imbalanced data; use precision, recall and F1.', 'Cross-validation gives a more reliable estimate than one split.', 'Regularisation and more data reduce overfitting.']::text[], '[{"title": "scikit-learn: model evaluation", "url": "https://scikit-learn.org/stable/modules/model_evaluation.html"}]'::jsonb, 60, array['Train, validation and test sets', 'Accuracy, precision, recall, F1', 'Confusion matrix and ROC-AUC', 'Cross-validation', 'Bias–variance trade-off', 'Regularisation']::text[], false from public.roadmap_milestones m join public.roadmaps r on r.id = m.roadmap_id and r.slug = 'ai-ml-engineer' and m.position = 3;

insert into public.roadmap_lessons (milestone_id, position, topic_id, title, summary, key_points, resources, est_minutes, subtopics, is_optional)
select m.id, 3, 'ml.unsupervised', 'Unsupervised learning', 'Unsupervised learning finds structure in unlabelled data: groups of similar items or a simpler representation.', array['k-means groups points around k centres.', 'Choose k with the elbow method or silhouette score.', 'PCA reduces dimensions while keeping most variance.', 'Scale features before distance-based methods.']::text[], '[{"title": "scikit-learn: unsupervised learning", "url": "https://scikit-learn.org/stable/unsupervised_learning.html"}]'::jsonb, 45, array['k-means clustering', 'Hierarchical clustering', 'DBSCAN', 'PCA', 'Anomaly detection']::text[], false from public.roadmap_milestones m join public.roadmaps r on r.id = m.roadmap_id and r.slug = 'ai-ml-engineer' and m.position = 3;

insert into public.roadmap_lessons (milestone_id, position, topic_id, title, summary, key_points, resources, est_minutes, subtopics, is_optional)
select m.id, 4, 'ml.feature_engineering', 'Feature engineering', 'Better inputs often beat fancier models. Feature engineering turns raw data into signals a model can use.', array['Encode categories with one-hot or ordinal encoding.', 'Scale numeric features for distance and gradient-based models.', 'Avoid data leakage: fit transforms on training data only.', 'Domain knowledge creates the most useful features.']::text[], '[{"title": "scikit-learn: preprocessing", "url": "https://scikit-learn.org/stable/modules/preprocessing.html"}]'::jsonb, 45, array['One-hot and ordinal encoding', 'Scaling and normalisation', 'Handling missing values', 'Creating new features', 'Avoiding data leakage']::text[], false from public.roadmap_milestones m join public.roadmaps r on r.id = m.roadmap_id and r.slug = 'ai-ml-engineer' and m.position = 3;

insert into public.roadmap_lessons (milestone_id, position, topic_id, title, summary, key_points, resources, est_minutes, subtopics, is_optional)
select m.id, 1, 'dl.neural_networks', 'Neural networks', 'Neural networks stack layers of weighted sums and non-linear activations, trained by gradient descent and backpropagation.', array['Each neuron computes a weighted sum plus bias, then an activation.', 'Backpropagation computes gradients; gradient descent updates weights.', 'ReLU is the default hidden-layer activation.', 'Learning rate too high diverges; too low trains slowly.']::text[], '[{"title": "3Blue1Brown: Neural networks", "url": "https://www.3blue1brown.com/topics/neural-networks"}]'::jsonb, 75, array['Perceptron and layers', 'Activation functions', 'Loss functions', 'Backpropagation and gradient descent', 'Overfitting: dropout and early stopping', 'PyTorch or TensorFlow basics']::text[], false from public.roadmap_milestones m join public.roadmaps r on r.id = m.roadmap_id and r.slug = 'ai-ml-engineer' and m.position = 4;

insert into public.roadmap_lessons (milestone_id, position, topic_id, title, summary, key_points, resources, est_minutes, subtopics, is_optional)
select m.id, 2, 'dl.cnn', 'Computer vision with CNNs', 'Convolutional neural networks learn visual features with small filters that slide across an image.', array['Convolutions share weights, so CNNs need far fewer parameters than dense layers.', 'Pooling shrinks feature maps and adds some translation tolerance.', 'Transfer learning reuses a pretrained model for a new task.', 'Data augmentation reduces overfitting on images.']::text[], '[{"title": "CS231n: Convolutional networks", "url": "https://cs231n.github.io/convolutional-networks/"}]'::jsonb, 60, array['Convolution and filters', 'Pooling', 'Classic architectures (ResNet)', 'Transfer learning', 'Data augmentation']::text[], true from public.roadmap_milestones m join public.roadmaps r on r.id = m.roadmap_id and r.slug = 'ai-ml-engineer' and m.position = 4;

insert into public.roadmap_lessons (milestone_id, position, topic_id, title, summary, key_points, resources, est_minutes, subtopics, is_optional)
select m.id, 3, 'dl.nlp_transformers', 'NLP and transformers', 'Transformers process sequences with attention and power modern NLP, from search to chatbots.', array['Text is split into tokens and mapped to embeddings.', 'Self-attention lets each token weigh every other token.', 'BERT-style models encode; GPT-style models generate.', 'Fine-tuning adapts a pretrained model to your task.']::text[], '[{"title": "The Illustrated Transformer", "url": "https://jalammar.github.io/illustrated-transformer/"}]'::jsonb, 75, array['Tokenisation and embeddings', 'Attention and self-attention', 'Encoder vs decoder models', 'Fine-tuning', 'Evaluation of text models']::text[], false from public.roadmap_milestones m join public.roadmaps r on r.id = m.roadmap_id and r.slug = 'ai-ml-engineer' and m.position = 4;

insert into public.roadmap_lessons (milestone_id, position, topic_id, title, summary, key_points, resources, est_minutes, subtopics, is_optional)
select m.id, 1, 'ml.mlops', 'Deploying ML (MLOps basics)', 'A model creates value only when it runs reliably in production. MLOps covers packaging, serving, monitoring and retraining.', array['Serve models behind an API (for example FastAPI).', 'Version data, code and models together.', 'Monitor for data drift: live data stops looking like training data.', 'Automate retraining and evaluation in a pipeline.']::text[], '[{"title": "MLOps principles", "url": "https://ml-ops.org/"}]'::jsonb, 45, array['Saving and loading models', 'Serving with an API', 'Docker for ML', 'Experiment tracking', 'Monitoring and data drift']::text[], false from public.roadmap_milestones m join public.roadmaps r on r.id = m.roadmap_id and r.slug = 'ai-ml-engineer' and m.position = 5;

insert into public.roadmap_lessons (milestone_id, position, topic_id, title, summary, key_points, resources, est_minutes, subtopics, is_optional)
select m.id, 2, 'dl.llm_apps', 'Building with LLMs', 'Large language models can be used through APIs to build assistants, search and automation. Know their strengths and limits.', array['Prompts should give context, the task and the output format.', 'LLMs can state false things confidently (hallucination).', 'Retrieval-augmented generation (RAG) grounds answers in your documents.', 'Evaluate outputs; never assume they are correct.']::text[], '[{"title": "Prompt Engineering Guide", "url": "https://www.promptingguide.ai/"}]'::jsonb, 45, array['Prompting basics', 'Hallucinations and limits', 'Embeddings and vector search', 'Retrieval-augmented generation (RAG)', 'Evaluating LLM output']::text[], true from public.roadmap_milestones m join public.roadmaps r on r.id = m.roadmap_id and r.slug = 'ai-ml-engineer' and m.position = 5;

insert into public.roadmap_lessons (milestone_id, position, topic_id, title, summary, key_points, resources, est_minutes, subtopics, is_optional)
select m.id, 1, s.topic_id, s.title, s.summary, s.key_points, s.resources, s.est_minutes, s.subtopics, false from public.roadmap_milestones m join public.roadmaps r on r.id = m.roadmap_id and r.slug = 'ai-ml-engineer' and m.position = 6
cross join lateral (select l.* from public.roadmap_lessons l join public.roadmap_milestones m2 on m2.id = l.milestone_id
  join public.roadmaps r2 on r2.id = m2.roadmap_id and r2.slug = 'software-engineering' where l.topic_id = 'dsa.arrays') s;

insert into public.roadmap_lessons (milestone_id, position, topic_id, title, summary, key_points, resources, est_minutes, subtopics, is_optional)
select m.id, 2, s.topic_id, s.title, s.summary, s.key_points, s.resources, s.est_minutes, s.subtopics, false from public.roadmap_milestones m join public.roadmaps r on r.id = m.roadmap_id and r.slug = 'ai-ml-engineer' and m.position = 6
cross join lateral (select l.* from public.roadmap_lessons l join public.roadmap_milestones m2 on m2.id = l.milestone_id
  join public.roadmaps r2 on r2.id = m2.roadmap_id and r2.slug = 'software-engineering' where l.topic_id = 'apt.quant') s;

insert into public.roadmap_lessons (milestone_id, position, topic_id, title, summary, key_points, resources, est_minutes, subtopics, is_optional)
select m.id, 3, s.topic_id, s.title, s.summary, s.key_points, s.resources, s.est_minutes, s.subtopics, false from public.roadmap_milestones m join public.roadmaps r on r.id = m.roadmap_id and r.slug = 'ai-ml-engineer' and m.position = 6
cross join lateral (select l.* from public.roadmap_lessons l join public.roadmap_milestones m2 on m2.id = l.milestone_id
  join public.roadmaps r2 on r2.id = m2.roadmap_id and r2.slug = 'software-engineering' where l.topic_id = 'career.resume') s;

insert into public.roadmap_lessons (milestone_id, position, topic_id, title, summary, key_points, resources, est_minutes, subtopics, is_optional)
select m.id, 4, s.topic_id, s.title, s.summary, s.key_points, s.resources, s.est_minutes, s.subtopics, false from public.roadmap_milestones m join public.roadmaps r on r.id = m.roadmap_id and r.slug = 'ai-ml-engineer' and m.position = 6
cross join lateral (select l.* from public.roadmap_lessons l join public.roadmap_milestones m2 on m2.id = l.milestone_id
  join public.roadmaps r2 on r2.id = m2.roadmap_id and r2.slug = 'software-engineering' where l.topic_id = 'career.hr') s;

insert into public.roadmaps (slug, domain, title, description, is_published) values ('cloud-engineer', 'tech', 'Cloud engineer', 'Linux and networking foundations, core cloud services, security and running reliable, cost-aware systems.', true);

insert into public.roadmap_milestones (roadmap_id, position, title, description)
select r.id, v.pos, v.title, v.description from public.roadmaps r, (values
  (1, 'Foundations', 'What every cloud engineer needs first.'),
  (2, 'Core services', 'Compute, storage and databases.'),
  (3, 'Networking and security', 'Private networks and who can access what.'),
  (4, 'Modern cloud', 'Containers, serverless and infrastructure as code.'),
  (5, 'Operations', 'Keep it running, keep it affordable.'),
  (6, 'Interview readiness', 'Turn your preparation into offers.')
) as v(pos, title, description) where r.slug = 'cloud-engineer';

insert into public.roadmap_lessons (milestone_id, position, topic_id, title, summary, key_points, resources, est_minutes, subtopics, is_optional)
select m.id, 1, 'os.linux', 'Linux basics', 'Servers, containers and cloud machines run Linux. You need to move around the file system, manage processes and fix permissions.', array['Everything is a file; paths start at /.', 'Permissions: read, write, execute for user, group and others.', 'ps, top and kill manage processes.', 'Package managers (apt, dnf) install software.']::text[], '[{"title": "Linux Journey", "url": "https://linuxjourney.com/"}]'::jsonb, 60, array['File system and navigation', 'Permissions and ownership', 'Processes and signals', 'Package management', 'Logs and services (systemd)']::text[], false from public.roadmap_milestones m join public.roadmaps r on r.id = m.roadmap_id and r.slug = 'cloud-engineer' and m.position = 1;

insert into public.roadmap_lessons (milestone_id, position, topic_id, title, summary, key_points, resources, est_minutes, subtopics, is_optional)
select m.id, 2, s.topic_id, s.title, s.summary, s.key_points, s.resources, s.est_minutes, s.subtopics, false from public.roadmap_milestones m join public.roadmaps r on r.id = m.roadmap_id and r.slug = 'cloud-engineer' and m.position = 1
cross join lateral (select l.* from public.roadmap_lessons l join public.roadmap_milestones m2 on m2.id = l.milestone_id
  join public.roadmaps r2 on r2.id = m2.roadmap_id and r2.slug = 'software-engineering' where l.topic_id = 'cs.networks') s;

insert into public.roadmap_lessons (milestone_id, position, topic_id, title, summary, key_points, resources, est_minutes, subtopics, is_optional)
select m.id, 3, 'cloud.concepts', 'Cloud computing concepts', 'Cloud computing rents computing resources on demand. Know the service models and who is responsible for what.', array['IaaS gives virtual machines; PaaS runs your code; SaaS is finished software.', 'Regions are geographic areas; availability zones are separate data centres within them.', 'Shared responsibility: the provider secures the cloud, you secure what you put in it.', 'Pay-as-you-go turns capital cost into operating cost.']::text[], '[{"title": "What is cloud computing? (AWS)", "url": "https://aws.amazon.com/what-is-cloud-computing/"}]'::jsonb, 45, array['IaaS, PaaS, SaaS', 'Regions and availability zones', 'Shared responsibility model', 'Pricing models', 'Major providers: AWS, Azure, GCP']::text[], false from public.roadmap_milestones m join public.roadmaps r on r.id = m.roadmap_id and r.slug = 'cloud-engineer' and m.position = 1;

insert into public.roadmap_lessons (milestone_id, position, topic_id, title, summary, key_points, resources, est_minutes, subtopics, is_optional)
select m.id, 1, 'cloud.compute', 'Compute: VMs and autoscaling', 'Compute services run your workloads, from full virtual machines to containers, scaling with demand.', array['Choose instance types by CPU, memory and cost.', 'Autoscaling adds or removes instances based on load.', 'Load balancers spread traffic across instances.', 'Spot or preemptible instances are cheap but can be stopped.']::text[], '[{"title": "Amazon EC2 documentation", "url": "https://docs.aws.amazon.com/ec2/"}]'::jsonb, 45, array['Virtual machines and instance types', 'Images (AMIs)', 'Autoscaling groups', 'Load balancers', 'Spot and reserved pricing']::text[], false from public.roadmap_milestones m join public.roadmaps r on r.id = m.roadmap_id and r.slug = 'cloud-engineer' and m.position = 2;

insert into public.roadmap_lessons (milestone_id, position, topic_id, title, summary, key_points, resources, est_minutes, subtopics, is_optional)
select m.id, 2, 'cloud.storage', 'Cloud storage', 'Clouds offer object, block and file storage. Each fits different jobs, and costs differ a lot.', array['Object storage (S3) is for files, backups and static assets.', 'Block storage attaches to a VM like a disk.', 'Storage classes trade access speed for cost.', 'Lifecycle rules move or delete old data automatically.']::text[], '[{"title": "Amazon S3 user guide", "url": "https://docs.aws.amazon.com/AmazonS3/latest/userguide/Welcome.html"}]'::jsonb, 30, array['Object vs block vs file storage', 'Buckets and objects', 'Storage classes and lifecycle', 'Versioning and backups', 'Access control and encryption']::text[], false from public.roadmap_milestones m join public.roadmaps r on r.id = m.roadmap_id and r.slug = 'cloud-engineer' and m.position = 2;

insert into public.roadmap_lessons (milestone_id, position, topic_id, title, summary, key_points, resources, est_minutes, subtopics, is_optional)
select m.id, 3, 'cloud.databases', 'Managed databases', 'Managed database services handle backups, patching and failover, so you can focus on the data.', array['Managed relational databases: RDS, Cloud SQL, Azure SQL.', 'NoSQL options: key-value, document, wide-column.', 'Read replicas scale reads; multi-AZ improves availability.', 'Automated backups enable point-in-time recovery.']::text[], '[{"title": "Amazon RDS", "url": "https://aws.amazon.com/rds/"}]'::jsonb, 30, array['Managed relational databases', 'NoSQL databases', 'Read replicas', 'Multi-AZ failover', 'Backups and point-in-time recovery']::text[], false from public.roadmap_milestones m join public.roadmaps r on r.id = m.roadmap_id and r.slug = 'cloud-engineer' and m.position = 2;

insert into public.roadmap_lessons (milestone_id, position, topic_id, title, summary, key_points, resources, est_minutes, subtopics, is_optional)
select m.id, 1, 'cloud.vpc', 'Cloud networking (VPC)', 'A virtual private cloud is your own isolated network in the cloud, with subnets, routes and firewalls.', array['Public subnets route to the internet; private subnets don''t directly.', 'Security groups are stateful firewalls on instances.', 'NAT gateways let private instances reach out without being reachable.', 'CIDR blocks define address ranges, like 10.0.0.0/16.']::text[], '[{"title": "What is Amazon VPC?", "url": "https://docs.aws.amazon.com/vpc/latest/userguide/what-is-amazon-vpc.html"}]'::jsonb, 45, array['VPCs and CIDR', 'Public and private subnets', 'Route tables and internet gateways', 'Security groups and NACLs', 'NAT gateways', 'VPN and peering']::text[], false from public.roadmap_milestones m join public.roadmaps r on r.id = m.roadmap_id and r.slug = 'cloud-engineer' and m.position = 3;

insert into public.roadmap_lessons (milestone_id, position, topic_id, title, summary, key_points, resources, est_minutes, subtopics, is_optional)
select m.id, 2, 'cloud.iam', 'Identity and access management', 'IAM controls who can do what in your cloud account. Most cloud breaches start with too much access.', array['Users are people; roles are identities that services assume.', 'Policies list allowed actions on resources.', 'Grant least privilege and use MFA.', 'Prefer temporary credentials (roles) over long-lived keys.']::text[], '[{"title": "AWS IAM introduction", "url": "https://docs.aws.amazon.com/IAM/latest/UserGuide/introduction.html"}]'::jsonb, 30, array['Users, groups and roles', 'Policies and permissions', 'Least privilege', 'MFA', 'Temporary credentials']::text[], false from public.roadmap_milestones m join public.roadmaps r on r.id = m.roadmap_id and r.slug = 'cloud-engineer' and m.position = 3;

insert into public.roadmap_lessons (milestone_id, position, topic_id, title, summary, key_points, resources, est_minutes, subtopics, is_optional)
select m.id, 3, 'devops.security', 'DevSecOps basics', 'Security works best when it''s built into the pipeline: scanning code, dependencies, images and secrets automatically.', array['Never commit secrets; scan repositories for them.', 'Scan dependencies and container images for known vulnerabilities.', 'Least privilege for people, services and pipelines.', 'Know the OWASP Top 10 web risks.']::text[], '[{"title": "OWASP Top 10", "url": "https://owasp.org/www-project-top-ten/"}]'::jsonb, 30, array['Secrets management', 'Dependency and image scanning', 'Least privilege', 'OWASP Top 10', 'Security in CI/CD']::text[], true from public.roadmap_milestones m join public.roadmaps r on r.id = m.roadmap_id and r.slug = 'cloud-engineer' and m.position = 3;

insert into public.roadmap_lessons (milestone_id, position, topic_id, title, summary, key_points, resources, est_minutes, subtopics, is_optional)
select m.id, 1, 'devops.containers', 'Docker and containers', 'Containers package an app with its dependencies so it runs the same everywhere.', array['An image is a template; a container is a running instance.', 'A Dockerfile describes how to build an image, layer by layer.', 'Containers share the host kernel, so they are lighter than VMs.', 'Use volumes for data that must outlive the container.']::text[], '[{"title": "Docker: Get started", "url": "https://docs.docker.com/get-started/"}]'::jsonb, 60, array['Images vs containers', 'Writing a Dockerfile', 'Layers and caching', 'Volumes and networking', 'Docker Compose', 'Container registries']::text[], false from public.roadmap_milestones m join public.roadmaps r on r.id = m.roadmap_id and r.slug = 'cloud-engineer' and m.position = 4;

insert into public.roadmap_lessons (milestone_id, position, topic_id, title, summary, key_points, resources, est_minutes, subtopics, is_optional)
select m.id, 2, 'cloud.serverless', 'Serverless', 'Serverless runs code without managing servers: you deploy functions and pay per execution.', array['Functions run on events: HTTP requests, file uploads, queue messages.', 'Scales to zero when idle, so you pay nothing.', 'Cold starts add latency to the first request.', 'Functions should be stateless; store state elsewhere.']::text[], '[{"title": "AWS Lambda developer guide", "url": "https://docs.aws.amazon.com/lambda/latest/dg/welcome.html"}]'::jsonb, 30, array['Functions as a service', 'Event triggers', 'Cold starts', 'Stateless design', 'API gateways']::text[], false from public.roadmap_milestones m join public.roadmaps r on r.id = m.roadmap_id and r.slug = 'cloud-engineer' and m.position = 4;

insert into public.roadmap_lessons (milestone_id, position, topic_id, title, summary, key_points, resources, est_minutes, subtopics, is_optional)
select m.id, 3, 'devops.iac', 'Infrastructure as code (Terraform)', 'Infrastructure as code describes servers, networks and databases in files, so they can be reviewed, versioned and recreated.', array['Declarative: describe the end state, the tool works out the steps.', 'terraform plan shows changes before apply makes them.', 'State tracks what Terraform manages; store it remotely and lock it.', 'Modules reuse infrastructure patterns.']::text[], '[{"title": "Terraform tutorials", "url": "https://developer.hashicorp.com/terraform/tutorials"}]'::jsonb, 45, array['Declarative vs imperative', 'Providers and resources', 'plan and apply', 'State and remote backends', 'Variables and modules']::text[], false from public.roadmap_milestones m join public.roadmaps r on r.id = m.roadmap_id and r.slug = 'cloud-engineer' and m.position = 4;

insert into public.roadmap_lessons (milestone_id, position, topic_id, title, summary, key_points, resources, est_minutes, subtopics, is_optional)
select m.id, 1, 'cloud.monitoring', 'Cloud monitoring and cost', 'Running in the cloud means watching both health and spend. Unwatched resources quietly cost money.', array['Use the provider''s metrics and logs (CloudWatch, Cloud Monitoring).', 'Set billing alerts and budgets from day one.', 'Tag resources by team and project to track cost.', 'Right-size or stop idle resources.']::text[], '[{"title": "Amazon CloudWatch", "url": "https://docs.aws.amazon.com/cloudwatch/"}]'::jsonb, 30, array['Metrics, logs and alarms', 'Billing alerts and budgets', 'Tagging for cost allocation', 'Right-sizing', 'Reserved and savings plans']::text[], false from public.roadmap_milestones m join public.roadmaps r on r.id = m.roadmap_id and r.slug = 'cloud-engineer' and m.position = 5;

insert into public.roadmap_lessons (milestone_id, position, topic_id, title, summary, key_points, resources, est_minutes, subtopics, is_optional)
select m.id, 2, 'cloud.high_availability', 'High availability and disaster recovery', 'Systems fail. High availability keeps services running through failures; disaster recovery restores them after big ones.', array['Run across multiple availability zones.', 'Remove single points of failure.', 'RPO = how much data you can lose; RTO = how long you can be down.', 'Test backups and failover regularly.']::text[], '[{"title": "Reliability pillar (AWS Well-Architected)", "url": "https://docs.aws.amazon.com/wellarchitected/latest/reliability-pillar/welcome.html"}]'::jsonb, 45, array['Single points of failure', 'Multi-AZ and multi-region', 'RPO and RTO', 'Backup strategies', 'Failover testing']::text[], false from public.roadmap_milestones m join public.roadmaps r on r.id = m.roadmap_id and r.slug = 'cloud-engineer' and m.position = 5;

insert into public.roadmap_lessons (milestone_id, position, topic_id, title, summary, key_points, resources, est_minutes, subtopics, is_optional)
select m.id, 1, s.topic_id, s.title, s.summary, s.key_points, s.resources, s.est_minutes, s.subtopics, false from public.roadmap_milestones m join public.roadmaps r on r.id = m.roadmap_id and r.slug = 'cloud-engineer' and m.position = 6
cross join lateral (select l.* from public.roadmap_lessons l join public.roadmap_milestones m2 on m2.id = l.milestone_id
  join public.roadmaps r2 on r2.id = m2.roadmap_id and r2.slug = 'software-engineering' where l.topic_id = 'cs.system_design') s;

insert into public.roadmap_lessons (milestone_id, position, topic_id, title, summary, key_points, resources, est_minutes, subtopics, is_optional)
select m.id, 2, s.topic_id, s.title, s.summary, s.key_points, s.resources, s.est_minutes, s.subtopics, false from public.roadmap_milestones m join public.roadmaps r on r.id = m.roadmap_id and r.slug = 'cloud-engineer' and m.position = 6
cross join lateral (select l.* from public.roadmap_lessons l join public.roadmap_milestones m2 on m2.id = l.milestone_id
  join public.roadmaps r2 on r2.id = m2.roadmap_id and r2.slug = 'software-engineering' where l.topic_id = 'career.resume') s;

insert into public.roadmap_lessons (milestone_id, position, topic_id, title, summary, key_points, resources, est_minutes, subtopics, is_optional)
select m.id, 3, s.topic_id, s.title, s.summary, s.key_points, s.resources, s.est_minutes, s.subtopics, false from public.roadmap_milestones m join public.roadmaps r on r.id = m.roadmap_id and r.slug = 'cloud-engineer' and m.position = 6
cross join lateral (select l.* from public.roadmap_lessons l join public.roadmap_milestones m2 on m2.id = l.milestone_id
  join public.roadmaps r2 on r2.id = m2.roadmap_id and r2.slug = 'software-engineering' where l.topic_id = 'career.hr') s;

insert into public.roadmaps (slug, domain, title, description, is_published) values ('devops-engineer', 'tech', 'DevOps engineer', 'Linux, Git, CI/CD, containers, Kubernetes, infrastructure as code and observability.', true);

insert into public.roadmap_milestones (roadmap_id, position, title, description)
select r.id, v.pos, v.title, v.description from public.roadmaps r, (values
  (1, 'Foundations', 'The tools you use every day.'),
  (2, 'Build and ship', 'Automate testing and packaging.'),
  (3, 'Orchestration and infrastructure', 'Run containers at scale and define infrastructure in code.'),
  (4, 'Operate', 'See what''s happening and keep it secure.'),
  (5, 'Interview readiness', 'Turn your preparation into offers.')
) as v(pos, title, description) where r.slug = 'devops-engineer';

insert into public.roadmap_lessons (milestone_id, position, topic_id, title, summary, key_points, resources, est_minutes, subtopics, is_optional)
select m.id, 1, 'os.linux', 'Linux basics', 'Servers, containers and cloud machines run Linux. You need to move around the file system, manage processes and fix permissions.', array['Everything is a file; paths start at /.', 'Permissions: read, write, execute for user, group and others.', 'ps, top and kill manage processes.', 'Package managers (apt, dnf) install software.']::text[], '[{"title": "Linux Journey", "url": "https://linuxjourney.com/"}]'::jsonb, 60, array['File system and navigation', 'Permissions and ownership', 'Processes and signals', 'Package management', 'Logs and services (systemd)']::text[], false from public.roadmap_milestones m join public.roadmaps r on r.id = m.roadmap_id and r.slug = 'devops-engineer' and m.position = 1;

insert into public.roadmap_lessons (milestone_id, position, topic_id, title, summary, key_points, resources, est_minutes, subtopics, is_optional)
select m.id, 2, 'os.shell', 'Shell scripting (Bash)', 'Bash scripts automate repetitive tasks: deployments, backups and log processing.', array['Pipes (|) connect the output of one command to another.', 'grep, awk, sed and sort process text quickly.', 'Check $? or use set -e to stop on errors.', 'Quote variables to avoid word-splitting bugs.']::text[], '[{"title": "LinuxCommand.org", "url": "https://linuxcommand.org/"}]'::jsonb, 45, array['Pipes and redirection', 'Variables and quoting', 'Conditionals and loops', 'Text tools: grep, awk, sed', 'Exit codes and set -e', 'Cron jobs']::text[], false from public.roadmap_milestones m join public.roadmaps r on r.id = m.roadmap_id and r.slug = 'devops-engineer' and m.position = 1;

insert into public.roadmap_lessons (milestone_id, position, topic_id, title, summary, key_points, resources, est_minutes, subtopics, is_optional)
select m.id, 3, 'devops.git', 'Git and version control', 'Git tracks changes and lets teams work in parallel. Every engineering job expects you to be fluent with it.', array['Commit small, focused changes with clear messages.', 'Branch for each feature; merge through pull requests.', 'git pull = fetch + merge (or rebase).', 'Resolve conflicts by editing, then add and commit.']::text[], '[{"title": "Pro Git book", "url": "https://git-scm.com/book/en/v2"}]'::jsonb, 45, array['init, add, commit, log', 'Branches and merging', 'Remotes: push, pull, fetch', 'Pull requests and code review', 'Merge conflicts', 'Rebase basics']::text[], false from public.roadmap_milestones m join public.roadmaps r on r.id = m.roadmap_id and r.slug = 'devops-engineer' and m.position = 1;

insert into public.roadmap_lessons (milestone_id, position, topic_id, title, summary, key_points, resources, est_minutes, subtopics, is_optional)
select m.id, 4, s.topic_id, s.title, s.summary, s.key_points, s.resources, s.est_minutes, s.subtopics, false from public.roadmap_milestones m join public.roadmaps r on r.id = m.roadmap_id and r.slug = 'devops-engineer' and m.position = 1
cross join lateral (select l.* from public.roadmap_lessons l join public.roadmap_milestones m2 on m2.id = l.milestone_id
  join public.roadmaps r2 on r2.id = m2.roadmap_id and r2.slug = 'software-engineering' where l.topic_id = 'cs.networks') s;

insert into public.roadmap_lessons (milestone_id, position, topic_id, title, summary, key_points, resources, est_minutes, subtopics, is_optional)
select m.id, 1, 'devops.ci_cd', 'CI/CD pipelines', 'Continuous integration builds and tests every change; continuous delivery makes releasing safe and routine.', array['CI runs build, lint and tests on every push.', 'Fail fast: put quick checks first.', 'Store secrets in the CI secret store, never in the repo.', 'CD deploys automatically to staging, then production.']::text[], '[{"title": "GitHub Actions documentation", "url": "https://docs.github.com/en/actions"}]'::jsonb, 45, array['CI vs CD', 'Pipeline stages', 'GitHub Actions workflows', 'Artifacts and caching', 'Secrets management', 'Deployment strategies (blue-green, canary)']::text[], false from public.roadmap_milestones m join public.roadmaps r on r.id = m.roadmap_id and r.slug = 'devops-engineer' and m.position = 2;

insert into public.roadmap_lessons (milestone_id, position, topic_id, title, summary, key_points, resources, est_minutes, subtopics, is_optional)
select m.id, 2, 'devops.containers', 'Docker and containers', 'Containers package an app with its dependencies so it runs the same everywhere.', array['An image is a template; a container is a running instance.', 'A Dockerfile describes how to build an image, layer by layer.', 'Containers share the host kernel, so they are lighter than VMs.', 'Use volumes for data that must outlive the container.']::text[], '[{"title": "Docker: Get started", "url": "https://docs.docker.com/get-started/"}]'::jsonb, 60, array['Images vs containers', 'Writing a Dockerfile', 'Layers and caching', 'Volumes and networking', 'Docker Compose', 'Container registries']::text[], false from public.roadmap_milestones m join public.roadmaps r on r.id = m.roadmap_id and r.slug = 'devops-engineer' and m.position = 2;

insert into public.roadmap_lessons (milestone_id, position, topic_id, title, summary, key_points, resources, est_minutes, subtopics, is_optional)
select m.id, 1, 'devops.kubernetes', 'Kubernetes', 'Kubernetes runs containers across many machines, restarting them, scaling them and routing traffic to them.', array['A Pod is the smallest deployable unit (one or more containers).', 'A Deployment keeps the desired number of Pods running.', 'A Service gives Pods a stable network address.', 'kubectl talks to the cluster API.']::text[], '[{"title": "Kubernetes concepts", "url": "https://kubernetes.io/docs/concepts/"}]'::jsonb, 75, array['Pods, ReplicaSets, Deployments', 'Services and Ingress', 'ConfigMaps and Secrets', 'Scaling and rolling updates', 'kubectl basics', 'Helm basics']::text[], false from public.roadmap_milestones m join public.roadmaps r on r.id = m.roadmap_id and r.slug = 'devops-engineer' and m.position = 3;

insert into public.roadmap_lessons (milestone_id, position, topic_id, title, summary, key_points, resources, est_minutes, subtopics, is_optional)
select m.id, 2, 'devops.iac', 'Infrastructure as code (Terraform)', 'Infrastructure as code describes servers, networks and databases in files, so they can be reviewed, versioned and recreated.', array['Declarative: describe the end state, the tool works out the steps.', 'terraform plan shows changes before apply makes them.', 'State tracks what Terraform manages; store it remotely and lock it.', 'Modules reuse infrastructure patterns.']::text[], '[{"title": "Terraform tutorials", "url": "https://developer.hashicorp.com/terraform/tutorials"}]'::jsonb, 45, array['Declarative vs imperative', 'Providers and resources', 'plan and apply', 'State and remote backends', 'Variables and modules']::text[], false from public.roadmap_milestones m join public.roadmaps r on r.id = m.roadmap_id and r.slug = 'devops-engineer' and m.position = 3;

insert into public.roadmap_lessons (milestone_id, position, topic_id, title, summary, key_points, resources, est_minutes, subtopics, is_optional)
select m.id, 3, 'cloud.concepts', 'Cloud computing concepts', 'Cloud computing rents computing resources on demand. Know the service models and who is responsible for what.', array['IaaS gives virtual machines; PaaS runs your code; SaaS is finished software.', 'Regions are geographic areas; availability zones are separate data centres within them.', 'Shared responsibility: the provider secures the cloud, you secure what you put in it.', 'Pay-as-you-go turns capital cost into operating cost.']::text[], '[{"title": "What is cloud computing? (AWS)", "url": "https://aws.amazon.com/what-is-cloud-computing/"}]'::jsonb, 45, array['IaaS, PaaS, SaaS', 'Regions and availability zones', 'Shared responsibility model', 'Pricing models', 'Major providers: AWS, Azure, GCP']::text[], false from public.roadmap_milestones m join public.roadmaps r on r.id = m.roadmap_id and r.slug = 'devops-engineer' and m.position = 3;

insert into public.roadmap_lessons (milestone_id, position, topic_id, title, summary, key_points, resources, est_minutes, subtopics, is_optional)
select m.id, 4, 'devops.config_mgmt', 'Configuration management (Ansible)', 'Configuration management keeps many servers set up the same way, automatically and repeatably.', array['Ansible is agentless: it connects over SSH.', 'Playbooks are YAML lists of tasks.', 'Idempotent tasks can run many times with the same result.', 'Inventories list the hosts to manage.']::text[], '[{"title": "Ansible documentation", "url": "https://docs.ansible.com/"}]'::jsonb, 30, array['Inventories', 'Playbooks and tasks', 'Idempotency', 'Roles', 'Variables and templates']::text[], true from public.roadmap_milestones m join public.roadmaps r on r.id = m.roadmap_id and r.slug = 'devops-engineer' and m.position = 3;

insert into public.roadmap_lessons (milestone_id, position, topic_id, title, summary, key_points, resources, est_minutes, subtopics, is_optional)
select m.id, 1, 'devops.observability', 'Monitoring and observability', 'You can''t fix what you can''t see. Metrics, logs and traces show how systems behave and why they fail.', array['Metrics are numbers over time; logs are events; traces follow one request.', 'Alert on symptoms users feel (errors, latency), not every blip.', 'The four golden signals: latency, traffic, errors, saturation.', 'Dashboards help, but alerts must be actionable.']::text[], '[{"title": "Prometheus overview", "url": "https://prometheus.io/docs/introduction/overview/"}]'::jsonb, 45, array['Metrics, logs and traces', 'Prometheus and Grafana', 'Golden signals', 'Alerting and on-call', 'SLIs, SLOs and error budgets']::text[], false from public.roadmap_milestones m join public.roadmaps r on r.id = m.roadmap_id and r.slug = 'devops-engineer' and m.position = 4;

insert into public.roadmap_lessons (milestone_id, position, topic_id, title, summary, key_points, resources, est_minutes, subtopics, is_optional)
select m.id, 2, 'devops.security', 'DevSecOps basics', 'Security works best when it''s built into the pipeline: scanning code, dependencies, images and secrets automatically.', array['Never commit secrets; scan repositories for them.', 'Scan dependencies and container images for known vulnerabilities.', 'Least privilege for people, services and pipelines.', 'Know the OWASP Top 10 web risks.']::text[], '[{"title": "OWASP Top 10", "url": "https://owasp.org/www-project-top-ten/"}]'::jsonb, 30, array['Secrets management', 'Dependency and image scanning', 'Least privilege', 'OWASP Top 10', 'Security in CI/CD']::text[], false from public.roadmap_milestones m join public.roadmaps r on r.id = m.roadmap_id and r.slug = 'devops-engineer' and m.position = 4;

insert into public.roadmap_lessons (milestone_id, position, topic_id, title, summary, key_points, resources, est_minutes, subtopics, is_optional)
select m.id, 1, s.topic_id, s.title, s.summary, s.key_points, s.resources, s.est_minutes, s.subtopics, false from public.roadmap_milestones m join public.roadmaps r on r.id = m.roadmap_id and r.slug = 'devops-engineer' and m.position = 5
cross join lateral (select l.* from public.roadmap_lessons l join public.roadmap_milestones m2 on m2.id = l.milestone_id
  join public.roadmaps r2 on r2.id = m2.roadmap_id and r2.slug = 'software-engineering' where l.topic_id = 'cs.system_design') s;

insert into public.roadmap_lessons (milestone_id, position, topic_id, title, summary, key_points, resources, est_minutes, subtopics, is_optional)
select m.id, 2, s.topic_id, s.title, s.summary, s.key_points, s.resources, s.est_minutes, s.subtopics, false from public.roadmap_milestones m join public.roadmaps r on r.id = m.roadmap_id and r.slug = 'devops-engineer' and m.position = 5
cross join lateral (select l.* from public.roadmap_lessons l join public.roadmap_milestones m2 on m2.id = l.milestone_id
  join public.roadmaps r2 on r2.id = m2.roadmap_id and r2.slug = 'software-engineering' where l.topic_id = 'career.resume') s;

insert into public.roadmap_lessons (milestone_id, position, topic_id, title, summary, key_points, resources, est_minutes, subtopics, is_optional)
select m.id, 3, s.topic_id, s.title, s.summary, s.key_points, s.resources, s.est_minutes, s.subtopics, false from public.roadmap_milestones m join public.roadmaps r on r.id = m.roadmap_id and r.slug = 'devops-engineer' and m.position = 5
cross join lateral (select l.* from public.roadmap_lessons l join public.roadmap_milestones m2 on m2.id = l.milestone_id
  join public.roadmaps r2 on r2.id = m2.roadmap_id and r2.slug = 'software-engineering' where l.topic_id = 'career.hr') s;

-- correct_index is 0 here; topic_check() shuffles options for every attempt.
insert into public.questions (topic_id, prompt, options, correct_index, explanation, source, validation_status) values
  ('python.basics', 'Which Python type stores key–value pairs?', array['dict', 'list', 'tuple', 'set']::text[], 0, 'A dict maps unique keys to values.', 'ai_generated', 'validated'),
  ('python.basics', 'What does [x * x for x in range(3)] produce?', array['[0, 1, 4]', '[1, 4, 9]', '[0, 1, 2]', '[0, 2, 4]']::text[], 0, 'range(3) is 0, 1, 2, and each is squared.', 'ai_generated', 'validated'),
  ('python.basics', 'Which of these is immutable?', array['tuple', 'list', 'dict', 'set']::text[], 0, 'Tuples can''t be changed after creation.', 'ai_generated', 'validated'),
  ('math.linear_algebra', 'Multiplying a 3×2 matrix by a 2×4 matrix gives a matrix of what shape?', array['3×4', '2×2', '4×3', 'It is not defined']::text[], 0, 'Inner dimensions (2) match; the result takes the outer dimensions.', 'ai_generated', 'validated'),
  ('math.linear_algebra', 'What is the dot product of [1, 2] and [3, 4]?', array['11', '10', '7', '[3, 8]']::text[], 0, '1×3 + 2×4 = 11.', 'ai_generated', 'validated'),
  ('math.linear_algebra', 'What does PCA use to find the main directions of variance in data?', array['Eigenvectors of the covariance matrix', 'The matrix inverse', 'Random projections only', 'The determinant alone']::text[], 0, 'The top eigenvectors of the covariance matrix are the principal components.', 'ai_generated', 'validated'),
  ('math.probability_stats', 'Which measure of centre is least affected by outliers?', array['Median', 'Mean', 'Range', 'Variance']::text[], 0, 'The median depends only on the middle value.', 'ai_generated', 'validated'),
  ('math.probability_stats', 'A fair coin is tossed twice. What is the probability of two heads?', array['1/4', '1/2', '1/3', '3/4']::text[], 0, 'Independent events: 1/2 × 1/2.', 'ai_generated', 'validated'),
  ('math.probability_stats', 'Two variables are strongly correlated. What can you conclude?', array['They move together, but one doesn''t necessarily cause the other', 'One causes the other', 'They are independent', 'Their means are equal']::text[], 0, 'Correlation alone never proves causation.', 'ai_generated', 'validated'),
  ('ml.numpy_pandas', 'In pandas, which selects rows by integer position?', array['iloc', 'loc', 'at', 'query']::text[], 0, 'loc selects by label; iloc by position.', 'ai_generated', 'validated'),
  ('ml.numpy_pandas', 'Why are NumPy operations usually faster than Python loops?', array['They are vectorised and run in optimised compiled code', 'They use more memory', 'They skip some elements', 'They run on the GPU by default']::text[], 0, 'NumPy pushes loops down into C.', 'ai_generated', 'validated'),
  ('ml.numpy_pandas', 'Which pandas method fills missing values?', array['fillna', 'dropna', 'isna', 'astype']::text[], 0, 'fillna replaces NaN with a value or method; dropna removes rows.', 'ai_generated', 'validated'),
  ('ml.supervised', 'Predicting a house price from its features is what kind of problem?', array['Regression', 'Classification', 'Clustering', 'Dimensionality reduction']::text[], 0, 'The target is a continuous number.', 'ai_generated', 'validated'),
  ('ml.supervised', 'Logistic regression is mainly used for what?', array['Classification', 'Regression of continuous values', 'Clustering', 'Reducing dimensions']::text[], 0, 'It outputs a probability for a class.', 'ai_generated', 'validated'),
  ('ml.supervised', 'Why do we keep a separate test set?', array['To estimate how the model performs on unseen data', 'To train faster', 'To increase training accuracy', 'To remove outliers']::text[], 0, 'Measuring on training data overstates performance.', 'ai_generated', 'validated'),
  ('ml.evaluation', 'A model scores 99% on training data and 60% on test data. What is happening?', array['Overfitting', 'Underfitting', 'Data leakage fixed', 'Perfect generalisation']::text[], 0, 'It memorised the training data instead of learning general patterns.', 'ai_generated', 'validated'),
  ('ml.evaluation', 'Only 1% of transactions are fraud. Why is accuracy a poor metric here?', array['Predicting ''not fraud'' every time already scores 99%', 'Accuracy can''t be computed', 'Fraud has no labels', 'Accuracy ignores the training set']::text[], 0, 'Use recall, precision or F1 on the rare class instead.', 'ai_generated', 'validated'),
  ('ml.evaluation', 'Recall answers which question?', array['Of all actual positives, how many did the model find?', 'Of all predicted positives, how many were right?', 'How fast is the model?', 'How many features were used?']::text[], 0, 'Recall = TP / (TP + FN).', 'ai_generated', 'validated'),
  ('ml.unsupervised', 'Which algorithm groups unlabelled data into k clusters?', array['k-means', 'Linear regression', 'Logistic regression', 'Naive Bayes']::text[], 0, 'k-means assigns each point to the nearest of k centroids.', 'ai_generated', 'validated'),
  ('ml.unsupervised', 'What is PCA mainly used for?', array['Reducing the number of dimensions', 'Classifying images', 'Filling missing labels', 'Increasing the number of features']::text[], 0, 'It projects data onto fewer components that keep most variance.', 'ai_generated', 'validated'),
  ('ml.unsupervised', 'Why scale features before k-means?', array['Distances would otherwise be dominated by large-valued features', 'k-means needs labels', 'Scaling adds more clusters', 'It is not needed']::text[], 0, 'k-means uses distances, so units matter.', 'ai_generated', 'validated'),
  ('ml.feature_engineering', 'How should you encode a ''city'' column with no natural order?', array['One-hot encoding', 'Ordinal encoding 1, 2, 3', 'Leave it as text', 'Drop every row']::text[], 0, 'One-hot avoids implying an order between categories.', 'ai_generated', 'validated'),
  ('ml.feature_engineering', 'You fit a scaler on the whole dataset before splitting. What is the problem?', array['Data leakage from the test set', 'The scaler won''t work', 'Training gets slower', 'There is no problem']::text[], 0, 'Test-set statistics leak into training. Fit on training data only.', 'ai_generated', 'validated'),
  ('ml.feature_engineering', 'Which models usually need feature scaling the most?', array['Distance-based models like k-NN', 'Decision trees', 'Random forests', 'Rule lists']::text[], 0, 'Tree models split on thresholds and don''t care about scale.', 'ai_generated', 'validated'),
  ('dl.neural_networks', 'What does backpropagation compute?', array['Gradients of the loss with respect to the weights', 'The final prediction only', 'The training data labels', 'The learning rate']::text[], 0, 'Gradient descent then uses these gradients to update weights.', 'ai_generated', 'validated'),
  ('dl.neural_networks', 'Why do neural networks need non-linear activation functions?', array['Without them, stacked layers collapse into one linear function', 'To make training faster only', 'To reduce memory', 'They don''t need them']::text[], 0, 'Non-linearity lets networks model complex patterns.', 'ai_generated', 'validated'),
  ('dl.neural_networks', 'Training loss shoots up and becomes NaN early. What is a likely cause?', array['The learning rate is too high', 'Too little data', 'Too many test samples', 'The activation is ReLU']::text[], 0, 'Large steps overshoot the minimum and diverge.', 'ai_generated', 'validated'),
  ('dl.cnn', 'What is the main advantage of convolutions over fully connected layers for images?', array['Shared weights mean far fewer parameters', 'They don''t need training', 'They only work on text', 'They remove the need for data']::text[], 0, 'The same filter is applied across the whole image.', 'ai_generated', 'validated'),
  ('dl.cnn', 'What does max pooling do?', array['Downsamples a feature map by keeping the largest value in each window', 'Adds more channels', 'Normalises the labels', 'Increases image resolution']::text[], 0, 'It reduces spatial size.', 'ai_generated', 'validated'),
  ('dl.cnn', 'You have only 500 labelled images. What is a strong approach?', array['Transfer learning from a pretrained model', 'Train a huge CNN from scratch', 'Use linear regression', 'Remove all augmentation']::text[], 0, 'Pretrained features need far less data.', 'ai_generated', 'validated'),
  ('dl.nlp_transformers', 'What mechanism lets a transformer relate every token to every other token?', array['Self-attention', 'Max pooling', 'Recurrence only', 'k-means']::text[], 0, 'Attention scores how much each token should focus on others.', 'ai_generated', 'validated'),
  ('dl.nlp_transformers', 'What are word embeddings?', array['Dense vectors that represent tokens', 'Spelling corrections', 'Lists of stop words', 'Image filters']::text[], 0, 'Similar words end up with similar vectors.', 'ai_generated', 'validated'),
  ('dl.nlp_transformers', 'GPT-style models are mainly designed to do what?', array['Generate text one token at a time', 'Cluster images', 'Sort arrays', 'Compress files']::text[], 0, 'They are decoder models trained to predict the next token.', 'ai_generated', 'validated'),
  ('ml.mlops', 'What is data drift?', array['Live input data changes so it no longer matches the training data', 'The model file gets corrupted', 'Training takes too long', 'Labels are encrypted']::text[], 0, 'Drift silently lowers accuracy; monitor for it.', 'ai_generated', 'validated'),
  ('ml.mlops', 'What is a common way to make a trained model usable by other apps?', array['Serve it behind an HTTP API', 'Email the weights file', 'Print predictions in a notebook', 'Retrain it on every request']::text[], 0, 'An API gives a stable interface for predictions.', 'ai_generated', 'validated'),
  ('ml.mlops', 'Why version datasets as well as code?', array['To reproduce exactly how a model was trained', 'To make files smaller', 'Because Git requires it', 'To speed up inference']::text[], 0, 'Reproducibility needs the same data, code and settings.', 'ai_generated', 'validated'),
  ('dl.llm_apps', 'What does retrieval-augmented generation (RAG) do?', array['Retrieves relevant documents and gives them to the model as context', 'Trains a model from scratch', 'Compresses the model', 'Removes the need for prompts']::text[], 0, 'Grounding in retrieved text reduces made-up answers.', 'ai_generated', 'validated'),
  ('dl.llm_apps', 'What is an LLM ''hallucination''?', array['A fluent but false or unsupported answer', 'A slow response', 'A refusal to answer', 'A tokenisation error']::text[], 0, 'Always verify important outputs.', 'ai_generated', 'validated'),
  ('dl.llm_apps', 'Which prompt is likely to work best?', array['One that gives context, the exact task and the output format', 'A single vague word', 'A very long list of unrelated rules', 'An empty prompt']::text[], 0, 'Clear context and format lead to more useful answers.', 'ai_generated', 'validated'),
  ('os.linux', 'What does chmod 755 file give the owner?', array['Read, write and execute', 'Read only', 'Read and write only', 'No permissions']::text[], 0, '7 = 4 (read) + 2 (write) + 1 (execute).', 'ai_generated', 'validated'),
  ('os.linux', 'Which command shows running processes?', array['ps', 'ls', 'cd', 'mkdir']::text[], 0, 'ps lists processes; top shows them live.', 'ai_generated', 'validated'),
  ('os.linux', 'What is the root of the Linux file system?', array['/', 'C:\', '~', '/home']::text[], 0, 'Every path starts from /. ~ is your home directory.', 'ai_generated', 'validated'),
  ('os.shell', 'What does the pipe | do in a shell?', array['Sends one command''s output to the next command''s input', 'Runs commands in the background', 'Comments out a line', 'Deletes a file']::text[], 0, 'For example, ls | grep log.', 'ai_generated', 'validated'),
  ('os.shell', 'Which command searches files for lines matching a pattern?', array['grep', 'cat', 'touch', 'chmod']::text[], 0, 'grep prints matching lines.', 'ai_generated', 'validated'),
  ('os.shell', 'What does command > out.txt do?', array['Writes the command''s output to out.txt, replacing its contents', 'Appends to out.txt', 'Reads input from out.txt', 'Deletes out.txt']::text[], 0, '>> appends; > overwrites.', 'ai_generated', 'validated'),
  ('devops.git', 'What does git fetch do?', array['Downloads remote changes without merging them', 'Deletes local branches', 'Pushes commits', 'Creates a new repository']::text[], 0, 'git pull is fetch followed by merge or rebase.', 'ai_generated', 'validated'),
  ('devops.git', 'Which command creates and switches to a new branch?', array['git switch -c feature', 'git commit -b feature', 'git push feature', 'git init feature']::text[], 0, 'git checkout -b feature also works.', 'ai_generated', 'validated'),
  ('devops.git', 'Two branches changed the same lines. What happens when you merge?', array['A merge conflict you must resolve', 'Git deletes both changes', 'Git always keeps the newest', 'The merge silently fails']::text[], 0, 'Edit the file, then add and commit the resolution.', 'ai_generated', 'validated'),
  ('devops.ci_cd', 'What is the main purpose of continuous integration?', array['Automatically build and test every change', 'Write documentation', 'Design the UI', 'Buy servers']::text[], 0, 'Problems are caught early, close to the change that caused them.', 'ai_generated', 'validated'),
  ('devops.ci_cd', 'Where should API keys used by a pipeline be stored?', array['In the CI system''s secret store', 'In the README', 'Hard-coded in the source', 'In the commit message']::text[], 0, 'Secrets in the repo can leak to anyone with access.', 'ai_generated', 'validated'),
  ('devops.ci_cd', 'A canary deployment does what?', array['Releases to a small share of users first, then expands', 'Deploys to everyone at once', 'Only runs tests', 'Rolls back every release']::text[], 0, 'Problems affect few users and can be rolled back.', 'ai_generated', 'validated'),
  ('devops.containers', 'What is the difference between an image and a container?', array['An image is a template; a container is a running instance of it', 'They are the same thing', 'A container builds images', 'Images only run on Windows']::text[], 0, 'You can start many containers from one image.', 'ai_generated', 'validated'),
  ('devops.containers', 'Why are containers lighter than virtual machines?', array['They share the host''s kernel instead of running a full OS each', 'They have no files', 'They can''t use the network', 'They run without a CPU']::text[], 0, 'VMs each include a guest operating system.', 'ai_generated', 'validated'),
  ('devops.containers', 'Which file defines how to build a Docker image?', array['Dockerfile', 'package.json', 'Makefile.lock', '.gitignore']::text[], 0, 'Each instruction adds a layer.', 'ai_generated', 'validated'),
  ('devops.kubernetes', 'What is the smallest deployable unit in Kubernetes?', array['A Pod', 'A Node', 'A Cluster', 'A Namespace']::text[], 0, 'A Pod wraps one or more containers.', 'ai_generated', 'validated'),
  ('devops.kubernetes', 'Which object keeps a set number of Pod replicas running and handles rolling updates?', array['Deployment', 'ConfigMap', 'Secret', 'PersistentVolume']::text[], 0, 'Deployments manage ReplicaSets for you.', 'ai_generated', 'validated'),
  ('devops.kubernetes', 'Pods come and go with changing IPs. What gives them a stable address?', array['A Service', 'A Volume', 'A Label only', 'A Job']::text[], 0, 'Services route to matching Pods.', 'ai_generated', 'validated'),
  ('devops.iac', 'What does terraform plan do?', array['Shows the changes Terraform would make, without making them', 'Deletes all resources', 'Applies changes immediately', 'Installs Terraform']::text[], 0, 'Review the plan, then run apply.', 'ai_generated', 'validated'),
  ('devops.iac', 'What is a key benefit of infrastructure as code?', array['Infrastructure can be versioned, reviewed and recreated consistently', 'Servers no longer need power', 'It removes the need for networking', 'It makes code run faster']::text[], 0, 'Changes go through the same review as application code.', 'ai_generated', 'validated'),
  ('devops.iac', 'Why store Terraform state remotely with locking?', array['So a team doesn''t overwrite each other''s changes', 'To make plans slower', 'Because local files are illegal', 'To hide resources from the cloud']::text[], 0, 'Locking prevents concurrent applies corrupting state.', 'ai_generated', 'validated'),
  ('devops.observability', 'Which data type follows a single request across many services?', array['A trace', 'A metric', 'A log level', 'A dashboard']::text[], 0, 'Distributed tracing links spans across services.', 'ai_generated', 'validated'),
  ('devops.observability', 'Which is one of the four golden signals?', array['Latency', 'Code coverage', 'Team size', 'Number of repositories']::text[], 0, 'Latency, traffic, errors and saturation.', 'ai_generated', 'validated'),
  ('devops.observability', 'What makes a good alert?', array['It is actionable and tied to user impact', 'It fires on every small fluctuation', 'It is never looked at', 'It only goes to email archives']::text[], 0, 'Noisy alerts get ignored.', 'ai_generated', 'validated'),
  ('devops.config_mgmt', 'What does idempotent mean for a configuration task?', array['Running it again doesn''t change anything once the system is in the desired state', 'It runs only once ever', 'It deletes old servers', 'It needs a reboot']::text[], 0, 'Safe re-runs are central to configuration management.', 'ai_generated', 'validated'),
  ('devops.config_mgmt', 'How does Ansible usually connect to Linux servers?', array['Over SSH, without an agent', 'Through an agent on every server', 'Using FTP', 'By email']::text[], 0, 'Being agentless makes Ansible easy to start with.', 'ai_generated', 'validated'),
  ('devops.config_mgmt', 'What format are Ansible playbooks written in?', array['YAML', 'XML', 'Binary', 'CSV']::text[], 0, 'Playbooks are YAML files of plays and tasks.', 'ai_generated', 'validated'),
  ('devops.security', 'What does ''least privilege'' mean?', array['Give each user or service only the access it needs', 'Give everyone admin access', 'Remove all passwords', 'Allow access only at night']::text[], 0, 'Limiting access limits damage when something is compromised.', 'ai_generated', 'validated'),
  ('devops.security', 'An API key was committed to a public repository. What should you do first?', array['Revoke or rotate the key immediately', 'Delete the commit and do nothing else', 'Rename the repository', 'Wait to see if it is used']::text[], 0, 'Assume it''s already leaked; history and forks can keep it.', 'ai_generated', 'validated'),
  ('devops.security', 'Why scan container images in CI?', array['To catch known vulnerabilities before deployment', 'To make images bigger', 'To change the base OS randomly', 'To skip tests']::text[], 0, 'Fixing before release is cheaper and safer.', 'ai_generated', 'validated'),
  ('cloud.concepts', 'Renting virtual machines that you manage yourself is which service model?', array['IaaS', 'SaaS', 'PaaS', 'FaaS only']::text[], 0, 'With IaaS you manage the OS and above.', 'ai_generated', 'validated'),
  ('cloud.concepts', 'What is an availability zone?', array['One or more separate data centres within a region', 'A pricing plan', 'A type of database', 'A user group']::text[], 0, 'Spreading across zones protects against a single data-centre failure.', 'ai_generated', 'validated'),
  ('cloud.concepts', 'Under the shared responsibility model, who is responsible for your data''s access settings?', array['You, the customer', 'Only the cloud provider', 'Nobody', 'The internet service provider']::text[], 0, 'The provider secures the infrastructure; you configure what you deploy.', 'ai_generated', 'validated'),
  ('cloud.compute', 'What does autoscaling do?', array['Adds or removes instances automatically based on demand', 'Makes one instance bigger forever', 'Backs up databases', 'Encrypts traffic']::text[], 0, 'It keeps performance steady while controlling cost.', 'ai_generated', 'validated'),
  ('cloud.compute', 'Which instances are cheapest but can be interrupted by the provider?', array['Spot or preemptible instances', 'Reserved instances', 'Dedicated hosts', 'On-demand instances']::text[], 0, 'Good for fault-tolerant batch work.', 'ai_generated', 'validated'),
  ('cloud.compute', 'What spreads incoming traffic across several instances?', array['A load balancer', 'A snapshot', 'An IAM role', 'A NAT gateway']::text[], 0, 'It also skips unhealthy instances.', 'ai_generated', 'validated'),
  ('cloud.storage', 'Which storage type is best for storing millions of images served on a website?', array['Object storage', 'Block storage attached to one VM', 'A spreadsheet', 'Instance memory']::text[], 0, 'Object storage scales cheaply and serves files over HTTP.', 'ai_generated', 'validated'),
  ('cloud.storage', 'Which storage type behaves like a disk attached to a virtual machine?', array['Block storage', 'Object storage', 'A CDN', 'DNS']::text[], 0, 'For example, Amazon EBS.', 'ai_generated', 'validated'),
  ('cloud.storage', 'What do lifecycle rules do?', array['Move or delete objects automatically after a set time', 'Encrypt the network', 'Create new users', 'Scale virtual machines']::text[], 0, 'Moving old data to cheaper classes saves money.', 'ai_generated', 'validated'),
  ('cloud.databases', 'What do read replicas mainly help with?', array['Scaling read traffic', 'Scaling writes without limit', 'Encrypting data', 'Reducing storage cost to zero']::text[], 0, 'Writes still go to the primary.', 'ai_generated', 'validated'),
  ('cloud.databases', 'What is the main benefit of a managed database service?', array['The provider handles backups, patching and failover', 'You get root access to the provider''s hardware', 'It is always free', 'It never needs indexes']::text[], 0, 'You still design schemas and queries.', 'ai_generated', 'validated'),
  ('cloud.databases', 'Which kind of database suits flexible JSON-like documents?', array['A document database', 'A spreadsheet', 'Block storage', 'A message queue']::text[], 0, 'For example, MongoDB or Firestore.', 'ai_generated', 'validated'),
  ('cloud.vpc', 'Where should a database server usually be placed?', array['In a private subnet', 'In a public subnet with an open port', 'Outside the VPC', 'On a laptop']::text[], 0, 'Only the app tier should reach it.', 'ai_generated', 'validated'),
  ('cloud.vpc', 'How many addresses does a /24 CIDR block contain?', array['256', '24', '1024', '65,536']::text[], 0, '32 − 24 = 8 bits, and 2⁸ = 256 (a few are reserved by the provider).', 'ai_generated', 'validated'),
  ('cloud.vpc', 'What lets instances in a private subnet download updates without accepting inbound connections?', array['A NAT gateway', 'A public IP on each instance', 'A load balancer', 'An S3 bucket']::text[], 0, 'Outbound traffic goes through the NAT.', 'ai_generated', 'validated'),
  ('cloud.iam', 'An app on a VM needs to read from storage. What is the best practice?', array['Attach a role with only the needed permission', 'Put an admin access key in the code', 'Make the bucket public', 'Share your own password']::text[], 0, 'Roles give temporary, scoped credentials.', 'ai_generated', 'validated'),
  ('cloud.iam', 'What does an IAM policy define?', array['Which actions are allowed or denied on which resources', 'The VM size', 'The network speed', 'The billing address']::text[], 0, 'Policies are attached to users, groups or roles.', 'ai_generated', 'validated'),
  ('cloud.iam', 'Why enable MFA on the root or admin account?', array['A stolen password alone is no longer enough to log in', 'It makes the account faster', 'It is required for billing', 'It removes all permissions']::text[], 0, 'MFA adds a second factor.', 'ai_generated', 'validated'),
  ('cloud.serverless', 'What is a ''cold start'' in serverless?', array['Extra delay when a function runs after being idle', 'A function that never runs', 'A database backup', 'A free tier']::text[], 0, 'The platform must start a new execution environment.', 'ai_generated', 'validated'),
  ('cloud.serverless', 'How are serverless functions typically billed?', array['Per execution and duration', 'A fixed monthly server fee', 'Per developer', 'Per line of code']::text[], 0, 'Idle time costs nothing.', 'ai_generated', 'validated'),
  ('cloud.serverless', 'Why should serverless functions be stateless?', array['Each call may run on a different instance', 'They can''t use variables', 'State is illegal in the cloud', 'To make them slower']::text[], 0, 'Keep state in a database or cache.', 'ai_generated', 'validated'),
  ('cloud.monitoring', 'What is the simplest way to avoid surprise cloud bills?', array['Set budgets and billing alerts', 'Never log in', 'Use only one region', 'Delete IAM users']::text[], 0, 'Alerts warn you before costs grow.', 'ai_generated', 'validated'),
  ('cloud.monitoring', 'Why tag cloud resources?', array['To track cost and ownership by team or project', 'To make them faster', 'To encrypt them', 'Tags are required to start a VM']::text[], 0, 'Tags make cost reports useful.', 'ai_generated', 'validated'),
  ('cloud.monitoring', 'A VM runs at 3% CPU all month. What should you consider?', array['Right-sizing it to a smaller instance or stopping it', 'Upgrading to a bigger one', 'Adding more VMs', 'Nothing']::text[], 0, 'You pay for capacity you don''t use.', 'ai_generated', 'validated'),
  ('cloud.high_availability', 'What does RTO (recovery time objective) measure?', array['How long a service can be down before it must be restored', 'How much data can be lost', 'The cost of backups', 'The number of servers']::text[], 0, 'RPO measures acceptable data loss.', 'ai_generated', 'validated'),
  ('cloud.high_availability', 'What is a single point of failure?', array['A component whose failure stops the whole system', 'A failed unit test', 'A backup copy', 'A load balancer with two targets']::text[], 0, 'Remove it with redundancy.', 'ai_generated', 'validated'),
  ('cloud.high_availability', 'How can a web app survive one data centre going down?', array['Run instances in multiple availability zones behind a load balancer', 'Use a bigger single server', 'Turn off monitoring', 'Store data only in memory']::text[], 0, 'Traffic shifts to the healthy zones.', 'ai_generated', 'validated');

insert into public.skill_badges (slug, name, description, icon, roadmap_slug, topic_ids, question_count, minutes, pass_percent, sort) values
  ('dsa-fundamentals', 'DSA fundamentals', 'Complexity, arrays, hashing, recursion, linked lists, stacks, queues, sorting and searching.', 'braces', 'software-engineering',
   array['dsa.complexity','dsa.arrays','dsa.hashing','dsa.recursion','dsa.linked_lists','dsa.stacks_queues','dsa.sorting_searching','dsa.two_pointers'], 30, 40, 70, 10),
  ('advanced-dsa', 'Advanced DSA', 'Trees, heaps, graphs and dynamic programming.', 'network', 'software-engineering',
   array['dsa.trees','dsa.heaps','dsa.graphs','dsa.dp'], 25, 40, 70, 20),
  ('cs-core', 'CS core', 'OOP, operating systems, databases and computer networks.', 'cpu', 'software-engineering',
   array['cs.oop','cs.os','cs.dbms','cs.networks'], 30, 35, 70, 30),
  ('aptitude', 'Aptitude', 'Quantitative, logical and verbal ability.', 'calculator', null,
   array['apt.quant','apt.logical','apt.verbal'], 30, 30, 65, 40),
  ('python-data', 'Python for data', 'Python, NumPy and pandas for data work.', 'code', 'ai-ml-engineer',
   array['python.basics','ml.numpy_pandas'], 20, 25, 70, 50),
  ('ml-foundations', 'ML foundations', 'Supervised and unsupervised learning, evaluation and features.', 'brain', 'ai-ml-engineer',
   array['ml.supervised','ml.evaluation','ml.unsupervised','ml.feature_engineering'], 25, 35, 70, 60),
  ('cloud-fundamentals', 'Cloud fundamentals', 'Cloud models, compute, storage, networking and IAM.', 'cloud', 'cloud-engineer',
   array['cloud.concepts','cloud.compute','cloud.storage','cloud.vpc','cloud.iam'], 25, 30, 70, 70),
  ('linux-shell', 'Linux and shell', 'Linux basics, permissions, processes and Bash scripting.', 'terminal', 'devops-engineer',
   array['os.linux','os.shell'], 20, 25, 70, 80),
  ('containers-k8s', 'Containers and Kubernetes', 'Docker images and containers, Kubernetes objects and deployments.', 'container', 'devops-engineer',
   array['devops.containers','devops.kubernetes'], 20, 30, 70, 90);
