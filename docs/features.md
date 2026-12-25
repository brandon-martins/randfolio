# RandFolio: Product Features

A high-level view of the features planned for v1.0 of the app (**RandFolio**, repo `randfolio`), drawn from [`spec.md`](../spec.md). Each feature names the user story it serves (1 analyse a deal, 2 save and compare, 3 track what I own) and the pull request that builds it, as listed in the build plan.

| #   | Feature                            | Story | PR  |
| --- | ---------------------------------- | ----- | --- |
| 1   | Deal calculator                    | 1     | 6   |
| 2   | Results summary                    | 1     | 6   |
| 3   | Assumptions panel                  | 1     | 6   |
| 4   | Twenty-year projection             | 1     | 6   |
| 5   | Interest-rate stress test          | 2     | 7   |
| 6   | Saved deals                        | 2     | 5   |
| 7   | Compare deals                      | 2     | 7   |
| 8   | My properties                      | 3     | 5   |
| 9   | Portfolio dashboard                | 3     | 7   |
| 10  | Account: register, log in, log out | all   | 4   |
| 11  | Continue as guest                  | all   | 4   |
| 12  | CSV export                         | 2, 3  | 7   |
| 13  | Navigation bar                     | all   | 6   |
| 14  | Loading, empty and error states    | all   | 6   |
| 15  | Responsive layout                  | all   | 6   |
| 16  | Accessible experience              | all   | 6   |

---

## 1. Deal calculator

**Description:** A form where the user describes a property deal they are considering: price, deposit, bond rate and term, monthly rent and monthly costs. Results appear as the user types, with no sign-up needed.

**User flow**

1. The user opens the calculator.
2. The user enters the price and deposit, then the bond rate and term.
3. The user enters the expected monthly rent and monthly costs (rates, levies, insurance, maintenance).
4. The user optionally adds any extra buying costs quoted by an attorney.
5. The results update as the values change.

**UI overview**

- One form with clearly labelled fields and units (rands, percent, years).
- The bond rate starts at the current prime rate, labelled with its source and date.
- Plain error messages next to any value that is not allowed, for example a deposit larger than the price.

---

## 2. Results summary

**Description:** The numbers that answer "does this deal work?": the real cash needed, the yields, and what the property earns or costs each month.

**User flow**

1. The user reads the summary beside or below the form.
2. The user opens the cost breakdown to see where the buying costs come from.

**UI overview**

- Cash needed: deposit plus transfer duty, attorney fees and Deeds Office fees.
- Gross yield, net yield and cash-on-cash return.
- Monthly cash flow after the bond, shown in the same plain style whether it is positive or negative.
- Months until the cash invested is earned back, or a clear "not within 20 years".
- A short "not financial advice" note.

---

## 3. Assumptions panel

**Description:** The four assumptions behind the projection, visible and changeable: rent growth, cost inflation, property appreciation and interest-rate change. Each starts with a cautious default that shows its source and date.

**User flow**

1. The user opens the **Assumptions** panel.
2. The user reads each default, its source and its "as at" date.
3. The user changes any value for this analysis, and the change is shown on the result.
4. The user resets to the defaults whenever they like.

**UI overview**

- A collapsible panel, closed by default so the main form stays short.
- Each value labelled "assumption, not a forecast".
- A "review these assumptions" notice when a default is more than six months old.

---

## 4. Twenty-year projection

**Description:** A year-by-year view of what the deal could look like over twenty years: rent, costs, cash flow, property value, bond balance and equity.

**User flow**

1. The user scrolls to the projection below the results.
2. The user reads the chart and can switch between cash flow, equity and total return.
3. The user opens the table to see every year's figures.

**UI overview**

- A line or bar chart with labelled axes and rand values.
- A table with one row per year, readable on a phone.
- A note that selling costs and tax are not included.

---

## 5. Interest-rate stress test

**Description:** Shows how the deal copes if the bond rate rises, so the user can see whether they could carry the property in a worse year.

**User flow**

1. The user opens the stress test on a deal.
2. The deal is shown again at the current rate and at 1, 2 and 3 percentage points higher.
3. The user compares the bond payment, monthly cash flow and break-even time at each rate.

**UI overview**

- A small table with one row per rate.
- Rows that turn negative are marked in words as well as colour.

---

## 6. Saved deals

**Description:** Lets a signed-in user keep the deals they have analysed and come back to them later.

**User flow**

1. After analysing a deal, the user chooses **Save deal** and gives it a name.
2. The user opens **My deals** to see everything saved.
3. The user opens a deal to continue editing, renames it, or deletes it.

**UI overview**

- A **Save deal** button that shows whether the deal is already saved.
- A list of saved deals with name, price and monthly cash flow.
- A confirmation before deleting.
- A friendly empty state when nothing has been saved yet.

---

## 7. Compare deals

**Description:** Puts two saved deals side by side so the user can choose between them.

**User flow**

1. The user selects two deals from **My deals**.
2. The comparison opens with both sets of results in matching rows.
3. The user changes the rate stress to see how both deals respond.

**UI overview**

- Two columns with the same rows: cash needed, yields, cash flow, break-even and twenty-year equity.
- The better value in each row is marked in words, not only colour.

---

## 8. My properties

**Description:** A record of properties the user already owns, with the figures needed to see how they perform.

**User flow**

1. The user chooses **Add property** and enters its name, value, bond balance, monthly bond payment, rent and monthly costs.
2. The user opens **My properties** to see the list.
3. The user edits or removes a property at any time.

**UI overview**

- A simple form and a list of properties.
- A friendly empty state when nothing has been added yet.
- A confirmation before removing a property.

---

## 9. Portfolio dashboard

**Description:** One page that adds up everything the user owns, so they know where they stand.

**User flow**

1. The user opens the dashboard.
2. The user reads total value, total equity, total debt, monthly income and net monthly cash flow.
3. The user selects a property to see its details.

**UI overview**

- Summary tiles for the totals.
- A chart or table showing each property's share of value and cash flow.
- A clear empty state with a link to add the first property.

---

## 10. Account: register, log in, log out

**Description:** Standard accounts so users can keep their saved deals and properties.

**User flow**

1. The user chooses to register with an email and password, or to log in with an existing account.
2. After signing in or registering, they land on My deals. A new guest returns to the calculator.
3. To leave, the user chooses to log out.

**UI overview**

- The password field has a **Show** / **Hide** button, so a long password can be checked before sending.
- Simple register and log-in forms.
- Clear error messages, for example for a wrong password.
- Log-out in the navigation bar once signed in.

---

## 11. Continue as guest

**Description:** A one-click way to try everything without signing up. A guest account is temporary and its data is deleted automatically after 24 hours. A guest can register to keep their data.

**User flow**

1. The user lands on the log-in or register screen.
2. The user selects **Continue as guest**.
3. A temporary account is created and they are signed in immediately.
4. They use saved deals and properties like any other user until the guest account expires, or they register to keep them.

**UI overview**

- A clearly visible **Continue as guest** button beside the normal sign-in options.
- A short note that guest data is deleted after 24 hours, with a **Register to keep my data** link (on the Save deal panel and on My deals, as "Register to keep them").

---

## 12. CSV export

**Description:** Lets the user take their data out as a spreadsheet file.

**User flow**

1. The user opens **My deals** or **My properties**.
2. The user chooses **Export Excel** or **Export CSV**.
3. A file downloads that opens in a spreadsheet program.

**UI overview**

- **Export Excel** and **Export CSV** buttons on each list.
- Column headings in plain English with units.

---

## 13. Navigation bar

**Description:** A bar at the top of every page for moving around the app and managing the account.

**User flow**

1. The user uses the bar to go to the calculator, My deals, My properties or the dashboard.
2. The user uses it to log in, log out, or continue as guest.

**UI overview**

- App wordmark and main navigation links.
- Account actions on the right.
- A colour theme switch (light, match the device, dark) whose choice is remembered in the browser.
- A menu that collapses to a button on phones.

---

## 14. Loading, empty and error states

**Description:** Every place that loads or lists content shows clear feedback instead of a blank screen.

**User flow**

1. While content loads, the user sees placeholder shapes where it will appear.
2. If there is nothing to show, for example no saved deals, the user sees a helpful message and a next step.
3. If something goes wrong, the user sees an error message with a **Retry** option.

**UI overview**

- Placeholder skeletons shaped like tiles, tables and charts.
- Friendly empty-state messages.
- Error messages with a retry button.

---

## 15. Responsive layout

**Description:** The app works well on phones, tablets and desktops.

**User flow**

1. The user opens the app on any device.
2. The layout adjusts to the screen size.
3. Tables and charts stay readable on a phone.

**UI overview**

- Layouts that adapt across mobile, tablet and desktop widths.
- Touch-friendly buttons and form fields, with number keypads for numeric fields on phones.

---

## 16. Accessible experience

**Description:** The app can be used with a keyboard and assistive technology, and respects user comfort settings.

**User flow**

1. The user completes the calculator, saves a deal and reads the results using the keyboard alone.
2. Screen readers announce labels, errors, results and chart descriptions.
3. Users who prefer less motion see reduced animation.

**UI overview**

- Clear focus outlines.
- Every form field has a visible label, and errors are announced.
- Text and chart colours meet contrast requirements, and meaning never depends on colour alone.
- Charts have a text or table alternative.

---

## Not in v1.0

The full list is in [`spec.md`](../spec.md#not-in-v1). In short: social login, email, an admin area, capital-sourcing guidance, billing, property listings and search, tax modelling, PDF files built by the app (printing a page to PDF is in), CSV import, sharing, and a mobile app.
