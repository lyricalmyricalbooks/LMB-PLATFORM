# Switch businesses while reviewing billing

Let owners select an owned shop from billing, including when opened without a shop ID. Preserve the active reading section and costs language, leaving card returns and one-time actions behind. Return to the selected dashboard or get help for that business.

Run node --test accounts/navigation.test.js accounts/billing.test.js. Try two owned shops with the same name and a third staff membership. Verify only the two owner choices appear. Deploy Platform publishes these assets, and reverting them rolls back the navigation.
