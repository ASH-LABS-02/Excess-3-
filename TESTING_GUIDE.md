# Testing Guide - AI Route Analysis & Delay Notification

## Prerequisites

### 1. Firebase Emulator Running
```bash
# Should already be running on port 5001
firebase emulators:start --only functions
```

### 2. Development Server Running
```bash
# In another terminal
npm run dev
```

### 3. Test Accounts
You need two accounts:
- **Carrier Account**: To test route analysis and delay submission
- **Shipper Account**: To test delay approval/rejection

---

## Test Case 1: AI Route Analysis (Carrier)

### Steps
1. **Login as Carrier**
   - Email: carrier@test.com
   - Password: (your test password)

2. **Browse Available Loads**
   - Navigate to Carrier Dashboard
   - You should see open loads

3. **View Load Details**
   - Click on any load card
   - You'll see load details page

4. **Open AI Route Analysis**
   - Click "AI Route Analysis" button (blue button with brain icon)
   - Modal should open with loading spinner

5. **Verify Analysis Sections**
   Check that all sections appear:
   - ✅ Carrier Insights (profitability, suitability, recommendation)
   - ✅ Weather Conditions (pickup and delivery)
   - ✅ Top 3 Suggested Routes
   - ✅ Top 3 Risk Factors
   - ✅ Potential Delays
   - ✅ AI Recommendations

### Expected Results
```
✓ Modal opens successfully
✓ AI analysis loads within 5-10 seconds
✓ Weather data displays for both locations
✓ Routes are ranked 1-3
✓ Risk factors show severity and mitigation
✓ Recommendations are specific and actionable
```

### What to Check
- [ ] Profitability score is between 0-100
- [ ] Weather shows temperature and conditions
- [ ] Best route is marked with green badge
- [ ] Each risk has severity level (low/medium/high)
- [ ] Delay predictions show hours and probability
- [ ] Pricing recommendations are in ₹ (Rupees)

---

## Test Case 2: Submit Delay Notification (Carrier)

### Steps
1. **In Route Analysis Modal**
   - Scroll to bottom
   - Find "Expect Delays?" section

2. **Click "Submit Delay Notification"**
   - Form should expand

3. **Select Delay Reasons**
   - Check 1-3 delay reasons from the list
   - Each shows estimated delay and probability

4. **Add Explanation**
   - Type in textarea: "Based on weather forecast and traffic patterns, requesting SLA extension"

5. **Review Total Delay**
   - Should show sum of selected delays
   - Example: "Total Estimated Delay: 3 hours"

6. **Submit**
   - Click "Send to Shipper"
   - Should see success message
   - Modal closes

### Expected Results
```
✓ Form expands when button clicked
✓ Checkboxes work for selecting reasons
✓ Total delay calculates automatically
✓ Submission succeeds
✓ Success alert appears
✓ Modal closes after submission
```

### What to Check
- [ ] Can select multiple reasons
- [ ] Can deselect reasons
- [ ] Total delay updates when selecting/deselecting
- [ ] Textarea accepts text input
- [ ] Submit button disabled if no reasons selected
- [ ] Success message appears

---

## Test Case 3: View Delay Notification (Shipper)

### Steps
1. **Logout from Carrier Account**

2. **Login as Shipper**
   - Email: shipper@test.com
   - Password: (your test password)

3. **Navigate to Load Details**
   - Go to Shipper Dashboard
   - Click on the load where delay was submitted

4. **Scroll to Delay Notifications Section**
   - Should see orange card with delay notification

5. **Review Notification Details**
   - Check total delay
   - Read delay reasons
   - Read carrier explanation

### Expected Results
```
✓ Delay notification card appears
✓ Status shows "PENDING APPROVAL"
✓ Total delay is correct
✓ All selected reasons are listed
✓ Carrier explanation is visible
✓ Approve/Reject buttons are present
```

### What to Check
- [ ] Card has orange border (pending status)
- [ ] Total delay matches what carrier submitted
- [ ] Each reason shows delay time and probability
- [ ] Carrier explanation is readable
- [ ] Timestamp shows when submitted

---

## Test Case 4: Approve Delay (Shipper)

### Steps
1. **In Delay Notification Card**
   - Click "Approve" button

2. **Add Comments**
   - Type: "Approved. Please keep me updated on progress."

3. **Submit Approval**
   - Click "Approve Delay" button
   - Wait for confirmation

4. **Verify Status Update**
   - Card should turn green
   - Status should show "APPROVED"
   - Your comments should appear

### Expected Results
```
✓ Comment form appears
✓ Can type in textarea
✓ Submission succeeds
✓ Card updates to green
✓ Status changes to APPROVED
✓ Comments are saved and displayed
✓ SLA is automatically updated
```

### What to Check
- [ ] Card border turns green
- [ ] Status badge shows "APPROVED"
- [ ] Your comments appear in "Your Response" section
- [ ] Timestamp shows when you responded
- [ ] Load SLA is increased by delay amount

---

## Test Case 5: Reject Delay (Shipper)

### Steps
1. **Create Another Delay Notification**
   - Login as carrier
   - Submit another delay notification

2. **Login as Shipper**
   - View the new notification

3. **Click "Reject" Button**

4. **Add Comments**
   - Type: "Cannot accept this delay. Please find alternative solution."

5. **Submit Rejection**
   - Click "Reject Delay" button

6. **Verify Status Update**
   - Card should turn red
   - Status should show "REJECTED"

### Expected Results
```
✓ Rejection form appears
✓ Can add comments
✓ Submission succeeds
✓ Card updates to red
✓ Status changes to REJECTED
✓ SLA is NOT updated
```

### What to Check
- [ ] Card border turns red
- [ ] Status badge shows "REJECTED"
- [ ] Comments are required for rejection
- [ ] Load SLA remains unchanged

---

## Test Case 6: Real-time Updates

### Steps
1. **Open Two Browser Windows**
   - Window 1: Shipper logged in, viewing load
   - Window 2: Carrier logged in, viewing same load

2. **Submit Delay (Carrier - Window 2)**
   - Submit a delay notification

3. **Watch Shipper View (Window 1)**
   - Should see notification appear automatically
   - No page refresh needed

4. **Approve/Reject (Shipper - Window 1)**
   - Respond to the notification

5. **Watch Carrier View (Window 2)**
   - Should see status update automatically

### Expected Results
```
✓ Notification appears in real-time for shipper
✓ Status updates in real-time for carrier
✓ No page refresh required
✓ Updates happen within 1-2 seconds
```

---

## Test Case 7: Multiple Delay Notifications

### Steps
1. **Submit Multiple Delays**
   - As carrier, submit 2-3 delay notifications
   - Use different reasons each time

2. **View All Notifications**
   - As shipper, view load details
   - Should see all notifications listed

3. **Respond to Each**
   - Approve some, reject others
   - Add different comments

4. **Verify History**
   - All notifications should show correct status
   - Comments should be preserved

### Expected Results
```
✓ Multiple notifications display correctly
✓ Each has independent status
✓ Can respond to each separately
✓ History is maintained
```

---

## Test Case 8: Error Handling

### Test Offline Mode
1. **Stop Firebase Emulator**
   ```bash
   # Stop the emulator
   Ctrl+C in emulator terminal
   ```

2. **Try to Open Route Analysis**
   - Should show fallback data
   - Should not crash

3. **Try to Submit Delay**
   - Should show error message
   - Should handle gracefully

### Expected Results
```
✓ App doesn't crash when functions unavailable
✓ Fallback data is shown
✓ Error messages are user-friendly
✓ Can still navigate the app
```

---

## Test Case 9: Edge Cases

### Test Empty Data
- [ ] Load with no weather data
- [ ] Load with minimal information
- [ ] Carrier with no trucks listed

### Test Long Text
- [ ] Very long carrier explanation (500+ chars)
- [ ] Very long shipper comments
- [ ] Load with long description

### Test Rapid Actions
- [ ] Submit delay, immediately cancel
- [ ] Approve, then try to change
- [ ] Multiple rapid submissions

---

## Debugging Tips

### Check Browser Console
```javascript
// Look for these logs
"Calling cloud function: analyzeRouteWithWeather"
"Cloud function analyzeRouteWithWeather succeeded"
"Delay notification submitted"
```

### Check Firebase Emulator Logs
```bash
# In emulator terminal, look for:
"analyzeRouteWithWeather called with: ..."
"submitDelayNotification called with: ..."
"respondToDelayNotification called with: ..."
```

### Check Firestore
```bash
# Open Emulator UI
http://localhost:4000

# Navigate to Firestore
# Check collections:
- loads (should have updated SLA)
- delayNotifications (should have new docs)
- negotiations (should have messages)
```

---

## Performance Benchmarks

### Expected Response Times
- Route Analysis: 5-10 seconds (includes OpenAI API call)
- Submit Delay: < 1 second
- Approve/Reject: < 1 second
- Real-time Updates: 1-2 seconds

### What's Normal
- First analysis may take longer (cold start)
- Weather API may timeout (fallback data used)
- OpenAI may take 5-15 seconds depending on load

### What's a Problem
- Analysis takes > 30 seconds
- Submissions fail repeatedly
- Real-time updates don't work
- UI freezes or crashes

---

## Common Issues & Solutions

### Issue: "Connection Refused" Error
**Solution**: Make sure Firebase emulator is running
```bash
firebase emulators:start --only functions
```

### Issue: Weather Data Not Showing
**Solution**: Check WEATHER_API_KEY in functions/.env
```bash
cat functions/.env | grep WEATHER_API_KEY
```

### Issue: AI Analysis Returns Generic Data
**Solution**: Check OPENAI_API_KEY in functions/.env
```bash
cat functions/.env | grep OPENAI_API_KEY
```

### Issue: Delay Notification Not Appearing
**Solution**: Check Firestore rules allow read/write
```bash
# Check firestore.rules
# Should allow authenticated users
```

### Issue: Real-time Updates Not Working
**Solution**: Check browser console for Firestore errors
```javascript
// Should see:
"Firestore listener attached"
// Should NOT see:
"Permission denied"
```

---

## Success Criteria

### All Tests Pass When:
- ✅ Route analysis loads with real AI data
- ✅ Weather data displays correctly
- ✅ Routes are ranked and detailed
- ✅ Delay notifications can be submitted
- ✅ Shippers can approve/reject
- ✅ Real-time updates work
- ✅ SLA updates automatically on approval
- ✅ Error handling works gracefully
- ✅ UI is responsive and intuitive
- ✅ No console errors

---

## Reporting Issues

If you find bugs, note:
1. **What you did** (steps to reproduce)
2. **What happened** (actual result)
3. **What should happen** (expected result)
4. **Browser console errors** (if any)
5. **Emulator logs** (if relevant)
6. **Screenshots** (if helpful)

---

**Happy Testing! 🚀**

The feature is fully implemented and ready for testing. Start with Test Case 1 and work through each scenario.
