# ShareSplit Test Suite

This document provides comprehensive documentation for the ShareSplit test suite, covering all calculation logic, business rules, and testing assumptions.

## 📋 Table of Contents

1. [Overview](#overview)
2. [Test Structure](#test-structure)
3. [Business Rules & Assumptions](#business-rules--assumptions)
4. [Calculation Logic](#calculation-logic)
5. [Test Categories](#test-categories)
6. [Running Tests](#running-tests)
7. [Test Data](#test-data)
8. [Debugging Tests](#debugging-tests)

## 🎯 Overview

The ShareSplit test suite is designed to comprehensively validate all calculation logic, ensuring that fair share calculations, balance computations, and data integrity are maintained across the application. The test suite covers both frontend and backend logic, with a focus on the critical calculation algorithms.

## 📁 Test Structure

```
tests/
├── setup.ts                          # Test environment setup
├── unit/
│   ├── calculations.test.ts          # Pure calculation logic tests
│   ├── keep-supabase-alive.test.ts   # Scheduled keep-alive request shape
│   └── supabase-functions.test.ts    # Supabase function tests
├── components/
│   └── ParticipantRoom.test.tsx      # React component tests
├── integration/
│   └── supabase-integration.test.ts  # Real database integration tests
└── README.md                         # This documentation
```

## 🏗️ Business Rules & Assumptions

### Core Business Logic

1. **Expense Split Types**
   - `by_groups`: Expenses split equally among all entities (groups + individuals)
   - `by_participants`: Expenses split equally among all participants

2. **Entity Types**
   - **Groups**: Multiple participants, `member_count > 1`
   - **Individuals**: Single participant, `member_count = 1`

3. **Fair Share Calculation**
   - Fair share by groups = Total expenses by groups ÷ Number of entities
   - Fair share by participants = Total expenses by participants ÷ Number of participants
   - For groups: Total fair share = Fair share by groups + (Fair share by participants × member_count)
   - For individuals: Total fair share = Fair share by groups + Fair share by participants

4. **Balance Calculation**
   - Balance = Total spent - Total fair share
   - Positive balance = entity is owed money (green styling)
   - Negative balance = entity owes money (red styling)

5. **Data Integrity**
   - All amounts stored as numeric/decimal in database
   - Frontend converts to numbers for calculations
   - Currency formatting handled separately
   - NULL values handled with COALESCE

## 🧮 Calculation Logic

### Frontend Calculations (ParticipantRoom.tsx)

```typescript
// Fair share calculations
const fairShareByGroups = Number(groupBalanceData.fair_share_by_groups) || 0
const fairShareByParticipants = (Number(groupBalanceData.fair_share_by_participants) || 0) * entity.member_count
const totalFairShare = fairShareByGroups + fairShareByParticipants

// Total spent calculation
const totalSpent = (Number(entity.total_spent_by_groups) || 0) + (Number(entity.total_spent_by_participants) || 0)

// Balance calculation
const balance = totalSpent - totalFairShare
```

### Database Function Logic

#### get_participant_data
- **Purpose**: Returns unified participant and entity data
- **Structure**: Includes all participant info, room data, and entity details

## 🧪 Test Categories

### 1. Unit Tests (`tests/unit/`)

#### calculations.test.ts
- **Purpose**: Test pure calculation logic without external dependencies
- **Coverage**: Fair share calculations, balance computations, edge cases
- **Mock Data**: Uses predefined test data to validate algorithms

**Key Test Scenarios:**
- Fair share by groups calculation
- Fair share by participants calculation (with member count multiplication)
- Total fair share calculation for groups and individuals
- Balance calculation for positive/negative/zero balances
- Edge cases: division by zero, null values, invalid strings
- Business logic validation

#### keep-supabase-alive.test.ts
- **Purpose**: Test the production keep-alive function without calling Supabase
- **Coverage**: Schedule, request URL, failure when `ping` is not OK, failure when credentials are missing
- **Mocking**: Stubs `fetch` and `Netlify.env`

The function under test is `netlify/functions/keep-supabase-alive.js`. A successful call must `POST` to `/rest/v1/rpc/ping` and must not fall back to the PostgREST root.

#### supabase-functions.test.ts
- **Purpose**: Test Supabase function behavior with mocked data
- **Coverage**: Function responses, data structure validation, error handling
- **Mocking**: Uses vi.mock() to mock Supabase client

**Key Test Scenarios:**
- Function return data structure validation
- JOIN condition validation (preventing cartesian products)
- Error handling for invalid tokens
- Performance testing with large datasets
- Data integrity across functions

### 2. Component Tests (`tests/components/`)

#### ParticipantRoom.test.tsx
- **Purpose**: Test React component rendering and calculation logic
- **Coverage**: Component behavior, calculation accuracy, UI rendering
- **Mocking**: Mocks all hooks and context providers

**Key Test Scenarios:**
- Calculation logic within component
- Loading and error state rendering
- Balance display and styling
- Member information display
- Edge case handling (null values, empty data)

### 3. Integration Tests (`tests/integration/`)

#### supabase-integration.test.ts
- **Purpose**: Test actual Supabase functions with real database
- **Coverage**: Real database operations, actual calculation accuracy
- **Isolation**: Creates and cleans up test data

**Key Test Scenarios:**
- Real database function calls
- Calculation accuracy with actual data
- JOIN condition validation (cartesian product prevention)
- Data consistency across functions
- Error handling with real database

## 🚀 Running Tests

### Prerequisites
```bash
# Install dependencies
npm install

# Set up environment variables (for integration tests)
cp .env.example .env
# Add your Supabase URL and anon key to .env
```

### Test Commands
```bash
# Run all tests
npm test

# Run tests with UI
npm run test:ui

# Run tests once (CI mode)
npm run test:run

# Run tests with coverage
npm run test:coverage

# Run specific test file
npm test calculations.test.ts

# Run tests in watch mode
npm test -- --watch
```

### Test Environment Setup
The test environment is configured in `tests/setup.ts` and includes:
- Jest DOM matchers
- Mocked Supabase client
- Mocked React Query
- Mocked React Router
- Mocked i18next
- Mocked IndexedDB and localStorage
- Mocked browser APIs (ResizeObserver, IntersectionObserver)

## 📊 Test Data

### Mock Data Structure

#### Group Balance Data
```typescript
const mockGroupBalanceData = {
  fair_share_by_groups: 33.33,
  fair_share_by_participants: 12.50,
  participant_group_id: 41,
  total_participants: 4,
  total_entities: 3
}
```

#### Entity Expenses Data
```typescript
const mockEntityExpenses = [
  {
    entity_id: 'group_41',
    entity_name: 'Stanzione',
    entity_type: 'group',
    total_spent_by_groups: 100,
    total_spent_by_participants: 50,
    member_count: 2,
    member_names: ['Giuseppe Verdi', 'Mario Rossi']
  },
  {
    entity_id: 'individual_73',
    entity_name: 'Solo Soletto',
    entity_type: 'individual',
    total_spent_by_groups: 0,
    total_spent_by_participants: 0,
    member_count: 1,
    member_names: ['Solo Soletto']
  }
]
```

### Expected Calculations

#### Stanzione Group (2 members)
- **Total Spent**: 100€ + 50€ = 150€
- **Fair Share by Groups**: 33.33€
- **Fair Share by Participants**: 12.50€ × 2 = 25€
- **Total Fair Share**: 33.33€ + 25€ = 58.33€
- **Balance**: 150€ - 58.33€ = +91.67€ (owed money)

#### Solo Soletto Individual (1 member)
- **Total Spent**: 0€ + 0€ = 0€
- **Fair Share by Groups**: 33.33€
- **Fair Share by Participants**: 12.50€ × 1 = 12.50€
- **Total Fair Share**: 33.33€ + 12.50€ = 45.83€
- **Balance**: 0€ - 45.83€ = -45.83€ (owes money)

## 🐛 Debugging Tests

### Common Issues

1. **Mock Not Working**
   ```typescript
   // Ensure mocks are cleared between tests
   beforeEach(() => {
     vi.clearAllMocks()
   })
   ```

2. **Async Test Failures**
   ```typescript
   // Use proper async/await
   it('should handle async operations', async () => {
     const result = await someAsyncFunction()
     expect(result).toBeDefined()
   })
   ```

3. **Component Rendering Issues**
   ```typescript
   // Ensure proper test wrapper
   render(
     <TestWrapper>
       <YourComponent />
     </TestWrapper>
   )
   ```

### Debugging Integration Tests

1. **Check Environment Variables**
   ```bash
   # Ensure .env file has correct Supabase credentials
   VITE_SUPABASE_URL=https://your-project.supabase.co
   VITE_SUPABASE_ANON_KEY=your-anon-key
   ```

2. **Database Connection Issues**
   ```typescript
   // Add logging to integration tests
   console.log('Test data setup:', { testRoomId, testParticipantId })
   ```

3. **Cleanup Issues**
   ```typescript
   // Ensure cleanup runs even if tests fail
   afterAll(async () => {
     try {
       await cleanupTestData()
     } catch (error) {
       console.error('Cleanup failed:', error)
     }
   })
   ```

## 🔍 Test Coverage

### Current Coverage Areas
- ✅ Pure calculation logic
- ✅ Supabase function behavior
- ✅ React component rendering
- ✅ Integration with real database
- ✅ Error handling and edge cases
- ✅ Data structure validation

### Coverage Goals
- [ ] 100% calculation logic coverage
- [ ] 90% component rendering coverage
- [ ] 100% database function coverage
- [ ] 100% error handling coverage

## 📝 Adding New Tests

### For New Calculation Logic
1. Add test cases to `tests/unit/calculations.test.ts`
2. Include edge cases and error conditions
3. Document business rules in test comments

### For New Components
1. Create test file in `tests/components/`
2. Mock all dependencies
3. Test both rendering and logic

### For New Database Functions
1. Add unit tests to `tests/unit/supabase-functions.test.ts`
2. Add integration tests to `tests/integration/supabase-integration.test.ts`
3. Test error conditions and edge cases

## 🎯 Key Testing Principles

1. **Isolation**: Each test should be independent
2. **Completeness**: Test all calculation paths
3. **Accuracy**: Verify mathematical correctness
4. **Edge Cases**: Test boundary conditions
5. **Error Handling**: Test failure scenarios
6. **Performance**: Test with realistic data volumes
7. **Maintainability**: Clear, documented test cases

This comprehensive test suite ensures that all ShareSplit calculations are accurate, reliable, and maintainable. 