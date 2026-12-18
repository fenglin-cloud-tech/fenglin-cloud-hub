// 行政服务适配层
// 后端契约 ecosystem/contracts/openapi/oac.yaml 尚未发布行政服务接口，本层按 REST 约定集中实现，
// 真实模式与演示模式共用同一组路径与出参映射，后端就绪后仅需在此层收敛字段差异：
//   GET  /api/oac/vehicles                          车辆资源（含司机与可派状态）
//   GET  /api/oac/vehicle-requests?status&keyword&page&size
//   POST /api/oac/vehicle-requests { purpose, destination, passengerCount, startTime, endTime, vehicleType, note }
//   POST /api/oac/vehicle-requests/{id}/dispatch { vehicleId, driverId, note }
//   POST /api/oac/vehicle-requests/{id}/return { mileage, returnAt, note }
//   GET  /api/oac/supply-items?category&keyword
//   POST /api/oac/supply-items/{id}/restock { quantity, note }
//   GET  /api/oac/supply-requests?status&keyword&page&size
//   POST /api/oac/supply-requests { itemId, quantity, reason, neededBy }
//   POST /api/oac/supply-requests/{id}/issue { issuedQuantity, note }
//   GET  /api/oac/meal-menus?from&to
//   GET  /api/oac/meal-orders?date&status&page&size
//   POST /api/oac/meal-orders { menuId, date, mealType, note }
//   POST /api/oac/meal-orders/{id}/cancel
//   GET  /api/oac/dorm-rooms?status
//   GET  /api/oac/dorm-assignments?status&page&size
//   POST /api/oac/dorm-assignments { roomId, employeeId, employeeName, department, checkInDate, note }
//   POST /api/oac/dorm-assignments/{id}/checkout { checkOutDate, note }
//   GET  /api/oac/admin-expenses?status&category&keyword&page&size
//   POST /api/oac/admin-expenses { category, amount, reason, occurredAt, note }
//   POST /api/oac/admin-expenses/{id}/approve { approved, comment }
//   GET  /api/oac/service-catalog
//   GET  /api/oac/service-tickets?status&keyword&page&size
//   POST /api/oac/service-tickets { catalogId, title, description, priority }
//   POST /api/oac/service-tickets/{id}/assign { assignee, note }
//   POST /api/oac/service-tickets/{id}/resolve { solution }
import { dateOnly, listOf, localIso } from './shared'

function pageResult(page, mapper) {
  if (Array.isArray(page)) {
    return {
      items: page.map(mapper),
      total: page.length,
      page: 1,
      size: page.length
    }
  }
  return {
    items: listOf(page?.items).map(mapper),
    total: Number(page?.total) || 0,
    page: Number(page?.page) || 1,
    size: Number(page?.size) || 20
  }
}

function listResult(payload, mapper) {
  return listOf(Array.isArray(payload) ? payload : payload?.items).map(mapper)
}

export function mapVehicle(item) {
  return {
    id: item.id,
    name: item.name || item.vehicleName || '',
    plateNo: item.plateNo || item.plate || '',
    type: item.type || item.vehicleType || 'SEDAN',
    seats: Number(item.seats) || 0,
    driverId: item.driverId || '',
    driverName: item.driverName || item.driver || '',
    status: item.status || 'AVAILABLE'
  }
}

export function mapVehicleRequest(item) {
  return {
    id: item.id,
    code: item.code || item.requestNo || `CAR-${item.id}`,
    purpose: item.purpose || '',
    destination: item.destination || '',
    passengerCount: Number(item.passengerCount ?? item.passengers) || 0,
    vehicleType: item.vehicleType || 'SEDAN',
    startAt: localIso(item.startTime || item.startAt),
    endAt: localIso(item.endTime || item.endAt),
    applicant: item.applicantName || item.applicant || '',
    department: item.department || item.departmentName || '',
    status: item.status || 'PENDING',
    vehicleId: item.vehicleId || '',
    vehicleName: item.vehicleName || '',
    plateNo: item.plateNo || '',
    driverId: item.driverId || '',
    driverName: item.driverName || '',
    dispatchNote: item.dispatchNote || '',
    dispatchedAt: localIso(item.dispatchedAt),
    returnedAt: localIso(item.returnedAt),
    mileage: item.mileage === undefined || item.mileage === null ? null : Number(item.mileage),
    returnNote: item.returnNote || '',
    note: item.note || '',
    createdAt: localIso(item.createdAt)
  }
}

export function mapSupplyItem(item) {
  return {
    id: item.id,
    code: item.code || item.sku || '',
    name: item.name || '',
    category: item.category || 'STATIONERY',
    unit: item.unit || '件',
    stock: Number(item.stock) || 0,
    safetyStock: Number(item.safetyStock) || 0,
    location: item.location || '',
    monthlyIssued: Number(item.monthlyIssued) || 0
  }
}

export function mapSupplyRequest(item) {
  return {
    id: item.id,
    code: item.code || item.requestNo || `SUP-${item.id}`,
    itemId: item.itemId || '',
    itemName: item.itemName || '',
    unit: item.unit || '件',
    quantity: Number(item.quantity) || 0,
    reason: item.reason || item.purpose || '',
    neededBy: dateOnly(item.neededBy),
    applicant: item.applicantName || item.applicant || '',
    department: item.department || item.departmentName || '',
    status: item.status || 'PENDING',
    issuedQuantity: item.issuedQuantity === undefined ? null : Number(item.issuedQuantity),
    issuedAt: localIso(item.issuedAt),
    note: item.note || '',
    createdAt: localIso(item.createdAt)
  }
}

export function mapMealMenu(item) {
  const quota = Number(item.quota) || 0
  const ordered = Number(item.ordered) || 0
  return {
    id: item.id,
    date: dateOnly(item.date),
    mealType: item.mealType || 'LUNCH',
    title: item.title || '',
    dishes: listOf(item.dishes),
    price: Number(item.price) || 0,
    quota,
    ordered,
    remaining: Math.max(0, quota - ordered)
  }
}

export function mapMealOrder(item) {
  return {
    id: item.id,
    code: item.code || `MEAL-${item.id}`,
    date: dateOnly(item.date),
    mealType: item.mealType || 'LUNCH',
    menuId: item.menuId || '',
    menuTitle: item.menuTitle || '',
    applicant: item.applicantName || item.applicant || '',
    department: item.department || item.departmentName || '',
    status: item.status || 'RESERVED',
    note: item.note || '',
    createdAt: localIso(item.createdAt)
  }
}

export function mapDormRoom(item) {
  const capacity = Number(item.capacity) || 0
  const occupied = Number(item.occupied ?? item.occupants) || 0
  const status = item.status
    || (occupied >= capacity ? 'FULL' : 'AVAILABLE')
  return {
    id: item.id,
    building: item.building || '',
    floor: Number(item.floor) || 0,
    roomNo: item.roomNo || item.name || '',
    capacity,
    occupied,
    gender: item.gender || 'MIXED',
    monthlyFee: Number(item.monthlyFee) || 0,
    status
  }
}

export function mapDormAssignment(item) {
  return {
    id: item.id,
    employeeId: item.employeeId || '',
    employeeName: item.employeeName || item.employee || '',
    department: item.department || item.departmentName || '',
    roomId: item.roomId || '',
    building: item.building || '',
    roomNo: item.roomNo || '',
    checkInDate: dateOnly(item.checkInDate),
    checkOutDate: dateOnly(item.checkOutDate),
    status: item.status || 'ACTIVE',
    note: item.note || '',
    createdAt: localIso(item.createdAt)
  }
}

export function mapExpense(item) {
  return {
    id: item.id,
    code: item.code || item.expenseNo || `EXP-${item.id}`,
    category: item.category || 'OFFICE',
    amount: Number(item.amount) || 0,
    reason: item.reason || '',
    occurredAt: dateOnly(item.occurredAt),
    applicant: item.applicantName || item.applicant || '',
    department: item.department || item.departmentName || '',
    status: item.status || 'PENDING',
    approver: item.approverName || item.approver || '',
    approvedAt: localIso(item.approvedAt),
    comment: item.comment || '',
    note: item.note || '',
    createdAt: localIso(item.createdAt)
  }
}

export function mapCatalog(item) {
  return {
    id: item.id,
    code: item.code || '',
    name: item.name || '',
    category: item.category || '',
    description: item.description || '',
    sla: item.sla || '',
    owner: item.owner || '',
    icon: item.icon || String(item.name || '服').charAt(0)
  }
}

export function mapTicket(item) {
  return {
    id: item.id,
    code: item.code || item.ticketNo || `TKT-${item.id}`,
    catalogId: item.catalogId || '',
    catalogName: item.catalogName || '',
    title: item.title || '',
    description: item.description || '',
    priority: item.priority || 'MEDIUM',
    status: item.status || 'OPEN',
    requester: item.requesterName || item.requester || '',
    department: item.department || item.departmentName || '',
    assignee: item.assignee || item.assigneeName || '',
    solution: item.solution || '',
    createdAt: localIso(item.createdAt),
    resolvedAt: localIso(item.resolvedAt)
  }
}

export function createAdminApi({ request, withQuery }) {
  return {
    adminVehicles: async () =>
      listResult(await request('/api/oac/vehicles'), mapVehicle),

    adminVehicleRequests: async (params = {}) => pageResult(
      await request(withQuery('/api/oac/vehicle-requests', {
        status: params.status === 'ALL' ? undefined : params.status,
        keyword: params.keyword,
        page: params.page,
        size: params.size || 100
      })),
      mapVehicleRequest
    ),
    adminCreateVehicleRequest: async body => mapVehicleRequest(
      await request('/api/oac/vehicle-requests', { method: 'POST', body })
    ),
    adminDispatchVehicle: async ({ id, vehicleId, driverId, note }) => mapVehicleRequest(
      await request(`/api/oac/vehicle-requests/${id}/dispatch`, {
        method: 'POST',
        body: { vehicleId, driverId, note }
      })
    ),
    adminReturnVehicle: async ({ id, mileage, returnAt, note }) => mapVehicleRequest(
      await request(`/api/oac/vehicle-requests/${id}/return`, {
        method: 'POST',
        body: { mileage, returnAt, note }
      })
    ),

    adminSupplyItems: async (params = {}) => listResult(
      await request(withQuery('/api/oac/supply-items', {
        category: params.category === 'ALL' ? undefined : params.category,
        keyword: params.keyword
      })),
      mapSupplyItem
    ),
    adminRestockSupplyItem: async ({ id, quantity, note }) => mapSupplyItem(
      await request(`/api/oac/supply-items/${id}/restock`, {
        method: 'POST',
        body: { quantity, note }
      })
    ),
    adminSupplyRequests: async (params = {}) => pageResult(
      await request(withQuery('/api/oac/supply-requests', {
        status: params.status === 'ALL' ? undefined : params.status,
        keyword: params.keyword,
        page: params.page,
        size: params.size || 100
      })),
      mapSupplyRequest
    ),
    adminCreateSupplyRequest: async body => mapSupplyRequest(
      await request('/api/oac/supply-requests', { method: 'POST', body })
    ),
    adminIssueSupplyRequest: async ({ id, issuedQuantity, note }) => mapSupplyRequest(
      await request(`/api/oac/supply-requests/${id}/issue`, {
        method: 'POST',
        body: { issuedQuantity, note }
      })
    ),

    adminMealMenus: async (params = {}) => listResult(
      await request(withQuery('/api/oac/meal-menus', {
        from: params.from,
        to: params.to
      })),
      mapMealMenu
    ),
    adminMealOrders: async (params = {}) => pageResult(
      await request(withQuery('/api/oac/meal-orders', {
        date: params.date,
        status: params.status === 'ALL' ? undefined : params.status,
        page: params.page,
        size: params.size || 100
      })),
      mapMealOrder
    ),
    adminCreateMealOrder: async body => mapMealOrder(
      await request('/api/oac/meal-orders', { method: 'POST', body })
    ),
    adminCancelMealOrder: async id => mapMealOrder(
      await request(`/api/oac/meal-orders/${id}/cancel`, { method: 'POST' })
    ),

    adminDormRooms: async (params = {}) => listResult(
      await request(withQuery('/api/oac/dorm-rooms', {
        status: params.status === 'ALL' ? undefined : params.status
      })),
      mapDormRoom
    ),
    adminDormAssignments: async (params = {}) => pageResult(
      await request(withQuery('/api/oac/dorm-assignments', {
        status: params.status === 'ALL' ? undefined : params.status,
        page: params.page,
        size: params.size || 100
      })),
      mapDormAssignment
    ),
    adminCreateDormAssignment: async body => mapDormAssignment(
      await request('/api/oac/dorm-assignments', { method: 'POST', body })
    ),
    adminCheckoutDormAssignment: async ({ id, checkOutDate, note }) => mapDormAssignment(
      await request(`/api/oac/dorm-assignments/${id}/checkout`, {
        method: 'POST',
        body: { checkOutDate, note }
      })
    ),

    adminExpenses: async (params = {}) => pageResult(
      await request(withQuery('/api/oac/admin-expenses', {
        status: params.status === 'ALL' ? undefined : params.status,
        category: params.category === 'ALL' ? undefined : params.category,
        keyword: params.keyword,
        page: params.page,
        size: params.size || 100
      })),
      mapExpense
    ),
    adminCreateExpense: async body => mapExpense(
      await request('/api/oac/admin-expenses', { method: 'POST', body })
    ),
    adminReviewExpense: async ({ id, approved, comment }) => mapExpense(
      await request(`/api/oac/admin-expenses/${id}/approve`, {
        method: 'POST',
        body: { approved, comment }
      })
    ),

    adminServiceCatalog: async () =>
      listResult(await request('/api/oac/service-catalog'), mapCatalog),
    adminServiceTickets: async (params = {}) => pageResult(
      await request(withQuery('/api/oac/service-tickets', {
        status: params.status === 'ALL' ? undefined : params.status,
        keyword: params.keyword,
        page: params.page,
        size: params.size || 100
      })),
      mapTicket
    ),
    adminCreateServiceTicket: async body => mapTicket(
      await request('/api/oac/service-tickets', { method: 'POST', body })
    ),
    adminAssignServiceTicket: async ({ id, assignee, note }) => mapTicket(
      await request(`/api/oac/service-tickets/${id}/assign`, {
        method: 'POST',
        body: { assignee, note }
      })
    ),
    adminResolveServiceTicket: async ({ id, solution }) => mapTicket(
      await request(`/api/oac/service-tickets/${id}/resolve`, {
        method: 'POST',
        body: { solution }
      })
    )
  }
}
