// The dataset tags every SQL question only as "Database". The patterns below were
// assigned by hand, from the usual solutions, and are stored with source = 'curated'.
export const SQL_PATTERNS = {
  sel: 'Basic SELECT Queries', whr: 'WHERE and Filtering', dis: 'DISTINCT', ord: 'ORDER BY and LIMIT',
  agg: 'Aggregate Functions', grp: 'GROUP BY', hav: 'HAVING', inn: 'INNER JOIN', lft: 'LEFT JOIN',
  rgt: 'RIGHT JOIN', mul: 'Multiple Table Joins', sub: 'Subqueries', cor: 'Correlated Subqueries',
  uni: 'UNION and UNION ALL', cas: 'CASE WHEN', exi: 'EXISTS and NOT EXISTS', win: 'Window Functions',
  rn: 'ROW_NUMBER', rnk: 'RANK and DENSE_RANK', cte: 'Common Table Expressions (CTEs)', adv: 'Advanced SQL Queries',
};

const table = `
second-highest-salary: sub dis ord rnk
employees-earning-more-than-their-managers: inn
rising-temperature: inn win
department-top-three-salaries: win rnk inn cor
delete-duplicate-emails: inn sub
consecutive-numbers: win dis inn
combine-two-tables: lft
nth-highest-salary: ord dis rnk sub
article-views-i: sel whr dis ord
exchange-seats: cas win
replace-employee-id-with-the-unique-identifier: lft
average-time-of-process-per-machine: inn agg grp
students-and-examinations: mul lft grp agg
rank-scores: win rnk cor
department-highest-salary: inn sub win rnk
employee-bonus: lft whr
managers-with-at-least-5-direct-reports: inn grp hav sub
find-customer-referee: sel whr
product-price-at-a-given-date: sub uni win
duplicate-emails: grp hav
movie-rating: uni mul grp ord
customers-who-never-order: lft exi sub
game-play-analysis-iv: sub agg cte
restaurant-growth: win sub cor
recyclable-and-low-fat-products: sel whr
user-activity-for-the-past-30-days-i: whr grp agg dis
game-play-analysis-i: grp agg
monthly-transactions-i: grp agg cas
average-selling-price: lft grp agg
invalid-tweets: sel whr
customer-who-visited-but-did-not-make-any-transactions: lft grp exi
last-person-to-fit-in-the-bus: win sub
product-sales-analysis-i: inn
percentage-of-users-attended-a-contest: grp agg sub
immediate-food-delivery-ii: sub agg cas
investments-in-2016: sub grp hav win
count-salary-categories: uni cas agg
big-countries: sel whr
triangle-judgement: cas
customer-placing-the-largest-number-of-orders: grp ord agg
primary-department-for-each-employee: grp hav uni sub win
human-traffic-of-stadium: win rn cte adv
confirmation-rate: lft grp agg cas
queries-quality-and-percentage: grp agg cas
friend-requests-ii-who-has-the-most-friends: uni grp ord
product-sales-analysis-iii: sub win rnk
project-employees-i: inn grp agg
swap-sex-of-employees: cas
not-boring-movies: whr ord
the-number-of-employees-which-report-to-each-employee: inn grp agg
trips-and-users: mul grp cas agg
fix-names-in-a-table: sel ord
patients-with-a-condition: whr
tree-node: cas sub
market-analysis-i: lft grp agg
customers-who-bought-all-products: grp hav sub
number-of-unique-subjects-taught-by-each-teacher: grp agg dis
find-followers-count: grp agg
actors-and-directors-who-cooperated-at-least-three-times: grp hav
biggest-single-number: grp hav sub
find-users-with-valid-e-mails: whr
sales-person: sub mul exi lft
classes-with-at-least-5-students: grp hav
employees-whose-manager-left-the-company: sub whr lft
reformat-department-table: cas grp agg
group-sold-products-by-the-date: grp agg dis
daily-leads-and-partners: grp agg dis
find-total-time-spent-by-each-employee: grp agg
rearrange-products-table: uni
market-analysis-ii: win rnk lft cas
all-people-report-to-the-given-manager: mul inn cte
list-the-products-ordered-in-a-period: inn grp hav
report-contiguous-dates: uni win rn cte adv
sales-analysis-iii: inn grp hav
median-employee-salary: win rn adv
find-product-recommendation-pairs: mul grp hav
the-latest-login-in-2020: whr grp agg
highest-grade-for-each-student: sub win rn
calculate-special-bonus: cas
top-travellers: lft grp agg ord
strong-friendship: mul cte uni grp adv
dna-pattern-recognition: whr cas
capital-gainloss: cas grp agg
user-activity-for-the-past-30-days-ii: grp agg sub
the-most-frequently-ordered-products-for-each-customer: win rnk grp mul
analyze-organization-hierarchy: cte adv
sales-by-day-of-the-week: lft cas grp
npv-queries: lft
customer-order-frequency: mul grp hav cas
find-cumulative-salary-of-an-employee: win adv
product-sales-analysis-ii: grp agg
sales-analysis-i: grp hav sub rnk
sales-analysis-ii: inn grp hav exi cor
find-the-team-size: win sub cor
students-with-invalid-departments: lft exi sub
friendly-movies-streamed-last-month: inn whr dis
warehouse-manager: inn grp agg
find-the-missing-ids: cte exi adv
all-valid-triplets-that-can-represent-a-country: mul whr
number-of-calls-between-two-persons: cas grp agg
products-price-for-each-store: cas grp
grand-slam-titles: uni inn grp
ad-free-sessions: exi lft
find-interview-candidates: uni win rn cte adv
longest-winning-streak: win rn cte adv
users-with-two-purchases-within-seven-days: inn win dis
number-of-times-a-driver-was-a-passenger: lft grp agg
products-with-three-or-more-orders-in-two-consecutive-years: grp hav win cte
product-sales-analysis-iv: win rnk inn grp
product-sales-analysis-v: inn grp ord
employees-with-deductions: lft grp cte
customers-with-strictly-increasing-purchases: win rnk cte adv
pizza-toppings-cost-analysis: mul ord
the-number-of-users-that-are-eligible-for-discount: whr agg dis
the-users-that-are-eligible-for-discount: whr dis
leetflex-banned-accounts: inn dis
analyze-subscription-conversion: inn grp agg cas
order-two-columns-independently: win rn
group-employees-of-the-same-salary: win rnk
change-null-values-in-a-table-to-the-previous-value: win rn cte
immediate-food-delivery-i: agg cas
game-play-analysis-v: win sub grp adv
game-play-analysis-ii: win rnk sub
game-play-analysis-iii: win cor
bank-account-summary-ii: inn grp hav
find-students-who-improved: win rn cte
find-covid-recovery-patients: inn grp cte
employees-with-missing-information: uni lft ord
find-the-subtasks-that-did-not-execute: cte lft adv
find-customers-with-positive-revenue-this-year: sel whr
activity-participants: grp hav sub
new-users-daily-count: whr grp sub agg
user-purchase-platform: uni cte lft adv
article-views-ii: grp hav dis
number-of-transactions-per-visit: lft cte win adv
find-books-with-no-available-copies: inn grp agg
unpopular-books: lft grp hav
friend-requests-i-overall-acceptance-rate: agg dis sub
page-recommendations: uni sub dis
page-recommendations-ii: uni mul grp exi adv
shortest-distance-in-a-plane: inn agg
reported-posts-ii: lft grp agg sub
get-highest-answer-rate-question: grp ord agg cas
project-employees-ii: grp hav sub rnk
project-employees-iii: inn win rnk
reported-posts: whr grp agg dis
number-of-comments-per-post: lft grp agg
ads-performance: grp agg cas ord
customers-who-bought-products-a-and-b-but-not-c: grp hav exi sub
apples-oranges: cas grp agg
finding-the-topic-of-each-post: lft grp adv
all-the-pairs-with-the-maximum-number-of-common-followers: inn grp win rnk
find-the-start-and-end-number-of-continuous-ranges: win rn grp
get-the-second-most-recent-activity: win rn uni
all-the-matches-of-the-league: inn
bank-account-summary: uni lft cas
find-median-given-frequency-of-numbers: win adv
weather-type-in-each-country: inn grp cas agg
evaluate-boolean-expression: mul cas
number-of-trusted-contacts-of-a-customer: mul lft grp
leetcodify-friends-recommendations: mul grp hav exi dis adv
leetcodify-similar-friends: mul grp hav dis adv
create-a-session-bar-chart: uni cas lft
hopper-company-queries-i: cte lft adv
hopper-company-queries-ii: cte lft adv
hopper-company-queries-iii: cte lft win adv
the-winner-university: cas agg sub
number-of-accounts-that-did-not-stream: exi whr agg
tournament-winners: uni win rnk grp adv
team-scores-in-football-tournament: lft cas grp
monthly-transactions-ii: uni grp agg
count-student-number-in-departments: lft grp agg ord
rectangles-area: inn whr
active-businesses: win grp hav
the-number-of-rich-customers: whr agg dis
find-loyal-customers: grp hav`;

export const SQL_QUESTIONS = new Map(table.trim().split('\n').map(line => {
  const [slug, codes] = line.split(': ');
  return [slug, codes.split(' ').map(c => {
    if (!SQL_PATTERNS[c]) throw new Error(`Unknown SQL pattern "${c}" for ${slug}`);
    return SQL_PATTERNS[c];
  })];
}));
