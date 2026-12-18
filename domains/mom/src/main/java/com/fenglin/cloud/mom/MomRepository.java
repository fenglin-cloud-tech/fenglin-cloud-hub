package com.fenglin.cloud.mom;

import org.springframework.jdbc.core.RowMapper;

import java.math.BigDecimal;
import java.sql.Date;
import java.sql.Timestamp;
import java.time.LocalDate;

/**
 * 制造域持久化行模型与结果集映射：字段与 V1__init.sql 一一对应。
 * 业务读写 SQL 位于各领域服务，此处只保留跨服务复用的行记录与映射器。
 */
final class MomRepository {

    private MomRepository() {
    }

    record MaterialRow(String id, String code, String name, String spec, String unit, String category,
                       String materialType, String sourceType, String scmMaterialId,
                       String planningStrategy, int leadDays, BigDecimal safetyStock, String status,
                       Timestamp createdAt, Timestamp updatedAt) {
    }

    record PlantRow(String id, String code, String name, String address, String manager,
                    String status, Timestamp createdAt, Timestamp updatedAt) {
    }

    record WorkshopRow(String id, String plantId, String plantCode, String code, String name,
                       String manager, String status, Timestamp createdAt, Timestamp updatedAt) {
    }

    record WorkCenterRow(String id, String plantId, String workshopId, String workshopCode,
                         String code, String name, BigDecimal capacityMinutesPerDay,
                         BigDecimal efficiency, String status, Timestamp createdAt,
                         Timestamp updatedAt) {
    }

    record CalendarRow(String id, String workCenterId, LocalDate calendarDate,
                       BigDecimal availableMinutes, String status, String remark, Timestamp createdAt,
                       Timestamp updatedAt) {
    }

    record InventoryRow(String id, String materialId, String materialCode, String plantId,
                        String warehouseId, BigDecimal onHandQty, BigDecimal inTransitQty,
                        BigDecimal safetyStock, Timestamp updatedAt) {
    }

    record BomRow(String id, String bomNo, String materialId, String materialCode,
                  String materialName, int version, String status, BigDecimal baseQty,
                  String plantId, LocalDate effectiveFrom, LocalDate effectiveTo, String description,
                  String createdBy, String releasedBy, Timestamp releasedAt, Timestamp createdAt,
                  Timestamp updatedAt) {
    }

    record BomLineRow(String id, String bomId, int lineNo, String componentMaterialId,
                      String componentCode, String componentName, String unit, BigDecimal quantity,
                      BigDecimal lossRate, String substituteGroup, int substituteRank,
                      String remark) {
    }

    record RoutingRow(String id, String routingNo, String materialId, String materialCode,
                      String materialName, int version, String status, String plantId,
                      LocalDate effectiveFrom, LocalDate effectiveTo, String description,
                      String createdBy, String releasedBy, Timestamp releasedAt, Timestamp createdAt,
                      Timestamp updatedAt) {
    }

    record OperationRow(String id, String routingId, int seqNo, String operationCode, String name,
                        String workCenterId, String workCenterCode, String workCenterName,
                        BigDecimal setupMinutes, BigDecimal runMinutesPerUnit,
                        BigDecimal queueMinutes, String description) {
    }

    record ParameterRow(String id, String operationId, String paramKey, String paramValue,
                        String unit, String remark) {
    }

    record EcnRow(String id, String ecnNo, String title, String changeReason, String changeType,
                  String materialId, String materialCode, String materialName, String targetBomId,
                  String targetRoutingId, String status, LocalDate effectiveDate,
                  String submittedBy, Timestamp submittedAt, String approvedBy,
                  Timestamp approvedAt, String rejectReason, Timestamp effectiveAt,
                  String createdBy, Timestamp createdAt, Timestamp updatedAt) {
    }

    record EcnLineRow(String id, String ecnId, int lineNo, String changeAction, String bomLineId,
                      String componentMaterialId, String componentCode, String componentName,
                      String unit, BigDecimal quantity, BigDecimal lossRate, String substituteGroup,
                      Integer substituteRank, String remark) {
    }

    record MpsRow(String id, String mpsNo, String name, String plantId, String period,
                  String status, String remark, String createdBy, String releasedBy,
                  Timestamp releasedAt, Timestamp createdAt, Timestamp updatedAt) {
    }

    record MpsLineRow(String id, String mpsId, int lineNo, String materialId, String materialCode,
                      String materialName, String unit, LocalDate demandDate, BigDecimal quantity,
                      int priority, String status, String remark) {
    }

    record MrpRunRow(String id, String runNo, String mpsId, String plantId, String status,
                     Timestamp runAt, String runBy, int demandCount, int plannedOrderCount,
                     String remark) {
    }

    record MrpDemandRow(String id, String runId, int level, String materialId, String materialCode,
                        String materialName, String unit, BigDecimal grossRequirement,
                        BigDecimal onHandQty, BigDecimal inTransitQty, BigDecimal safetyStock,
                        BigDecimal netRequirement, BigDecimal plannedOrderQty,
                        LocalDate plannedStartDate, LocalDate plannedReleaseDate, String sourceType,
                        String parentMaterialCode, String bomId) {
    }

    record PlannedOrderRow(String id, String runId, String orderNo, String materialId,
                           String materialCode, String materialName, String unit, String orderType,
                           BigDecimal quantity, LocalDate startDate, LocalDate dueDate,
                           String status, String sourceType, String sourceRef) {
    }

    record CapacityLoadRow(String id, String plantId, String workCenterId, String workCenterCode,
                           String workCenterName, LocalDate loadDate, BigDecimal requiredMinutes,
                           BigDecimal availableMinutes, BigDecimal loadRate, String sourceType,
                           String sourceRef) {
    }

    record ScheduleRow(String id, String scheduleNo, String plantId, String orderId,
                       String orderNo, String materialId, String materialCode, String materialName,
                       int operationSeq, String operationCode, String operationName,
                       String workCenterId, String workCenterCode, String workCenterName,
                       Timestamp plannedStart, Timestamp plannedEnd, BigDecimal requiredMinutes,
                       int priority, String status) {
    }

    record OrderRow(String id, String orderNo, String materialId, String materialCode,
                    String materialName, String unit, String plantId, BigDecimal quantity,
                    String status, LocalDate plannedStartDate, LocalDate plannedEndDate,
                    String sourceType, String sourceRef, String mpsId, String mrpRunId,
                    String plannedOrderId, String releasedBy, Timestamp releasedAt,
                    Timestamp closedAt, String remark, Timestamp createdAt, Timestamp updatedAt) {
    }

    record OrderLineRow(String id, String orderId, int lineNo, String lineType, String materialId,
                        String materialCode, String materialName, String unit,
                        BigDecimal requiredQty, BigDecimal issuedQty, Integer operationSeq,
                        String remark) {
    }

    static final RowMapper<MaterialRow> MATERIAL_MAPPER = (rs, i) -> new MaterialRow(
            rs.getString("id"), rs.getString("code"), rs.getString("name"), rs.getString("spec"),
            rs.getString("unit"), rs.getString("category"), rs.getString("material_type"),
            rs.getString("source_type"), rs.getString("scm_material_id"),
            rs.getString("planning_strategy"), rs.getInt("lead_days"),
            rs.getBigDecimal("safety_stock"), rs.getString("status"),
            rs.getTimestamp("created_at"), rs.getTimestamp("updated_at"));

    static final RowMapper<PlantRow> PLANT_MAPPER = (rs, i) -> new PlantRow(
            rs.getString("id"), rs.getString("code"), rs.getString("name"),
            rs.getString("address"), rs.getString("manager"), rs.getString("status"),
            rs.getTimestamp("created_at"), rs.getTimestamp("updated_at"));

    static final RowMapper<WorkshopRow> WORKSHOP_MAPPER = (rs, i) -> new WorkshopRow(
            rs.getString("id"), rs.getString("plant_id"), rs.getString("plant_code"),
            rs.getString("code"), rs.getString("name"), rs.getString("manager"),
            rs.getString("status"), rs.getTimestamp("created_at"),
            rs.getTimestamp("updated_at"));

    static final RowMapper<WorkCenterRow> WORK_CENTER_MAPPER = (rs, i) -> new WorkCenterRow(
            rs.getString("id"), rs.getString("plant_id"), rs.getString("workshop_id"),
            rs.getString("workshop_code"), rs.getString("code"), rs.getString("name"),
            rs.getBigDecimal("capacity_minutes_per_day"), rs.getBigDecimal("efficiency"),
            rs.getString("status"), rs.getTimestamp("created_at"),
            rs.getTimestamp("updated_at"));

    static final RowMapper<CalendarRow> CALENDAR_MAPPER = (rs, i) -> new CalendarRow(
            rs.getString("id"), rs.getString("work_center_id"),
            localDate(rs.getDate("calendar_date")), rs.getBigDecimal("available_minutes"),
            rs.getString("status"), rs.getString("remark"), rs.getTimestamp("created_at"),
            rs.getTimestamp("updated_at"));

    static final RowMapper<InventoryRow> INVENTORY_MAPPER = (rs, i) -> new InventoryRow(
            rs.getString("id"), rs.getString("material_id"), rs.getString("material_code"),
            rs.getString("plant_id"), rs.getString("warehouse_id"),
            rs.getBigDecimal("on_hand_qty"), rs.getBigDecimal("in_transit_qty"),
            rs.getBigDecimal("safety_stock"), rs.getTimestamp("updated_at"));

    static final RowMapper<BomRow> BOM_MAPPER = (rs, i) -> new BomRow(
            rs.getString("id"), rs.getString("bom_no"), rs.getString("material_id"),
            rs.getString("material_code"), rs.getString("material_name"), rs.getInt("version"),
            rs.getString("status"), rs.getBigDecimal("base_qty"), rs.getString("plant_id"),
            localDate(rs.getDate("effective_from")), localDate(rs.getDate("effective_to")),
            rs.getString("description"), rs.getString("created_by"), rs.getString("released_by"),
            rs.getTimestamp("released_at"), rs.getTimestamp("created_at"),
            rs.getTimestamp("updated_at"));

    static final RowMapper<BomLineRow> BOM_LINE_MAPPER = (rs, i) -> new BomLineRow(
            rs.getString("id"), rs.getString("bom_id"), rs.getInt("line_no"),
            rs.getString("component_material_id"), rs.getString("component_code"),
            rs.getString("component_name"), rs.getString("unit"), rs.getBigDecimal("quantity"),
            rs.getBigDecimal("loss_rate"), rs.getString("substitute_group"),
            rs.getInt("substitute_rank"), rs.getString("remark"));

    static final RowMapper<RoutingRow> ROUTING_MAPPER = (rs, i) -> new RoutingRow(
            rs.getString("id"), rs.getString("routing_no"), rs.getString("material_id"),
            rs.getString("material_code"), rs.getString("material_name"), rs.getInt("version"),
            rs.getString("status"), rs.getString("plant_id"),
            localDate(rs.getDate("effective_from")), localDate(rs.getDate("effective_to")),
            rs.getString("description"), rs.getString("created_by"), rs.getString("released_by"),
            rs.getTimestamp("released_at"), rs.getTimestamp("created_at"),
            rs.getTimestamp("updated_at"));

    static final RowMapper<OperationRow> OPERATION_MAPPER = (rs, i) -> new OperationRow(
            rs.getString("id"), rs.getString("routing_id"), rs.getInt("seq_no"),
            rs.getString("operation_code"), rs.getString("name"), rs.getString("work_center_id"),
            rs.getString("work_center_code"), rs.getString("work_center_name"),
            rs.getBigDecimal("setup_minutes"), rs.getBigDecimal("run_minutes_per_unit"),
            rs.getBigDecimal("queue_minutes"), rs.getString("description"));

    static final RowMapper<ParameterRow> PARAMETER_MAPPER = (rs, i) -> new ParameterRow(
            rs.getString("id"), rs.getString("operation_id"), rs.getString("param_key"),
            rs.getString("param_value"), rs.getString("unit"), rs.getString("remark"));

    static final RowMapper<EcnRow> ECN_MAPPER = (rs, i) -> new EcnRow(
            rs.getString("id"), rs.getString("ecn_no"), rs.getString("title"),
            rs.getString("change_reason"), rs.getString("change_type"), rs.getString("material_id"),
            rs.getString("material_code"), rs.getString("material_name"),
            rs.getString("target_bom_id"), rs.getString("target_routing_id"), rs.getString("status"),
            localDate(rs.getDate("effective_date")), rs.getString("submitted_by"),
            rs.getTimestamp("submitted_at"), rs.getString("approved_by"),
            rs.getTimestamp("approved_at"), rs.getString("reject_reason"),
            rs.getTimestamp("effective_at"), rs.getString("created_by"),
            rs.getTimestamp("created_at"), rs.getTimestamp("updated_at"));

    static final RowMapper<EcnLineRow> ECN_LINE_MAPPER = (rs, i) -> new EcnLineRow(
            rs.getString("id"), rs.getString("ecn_id"), rs.getInt("line_no"),
            rs.getString("change_action"), rs.getString("bom_line_id"),
            rs.getString("component_material_id"), rs.getString("component_code"),
            rs.getString("component_name"), rs.getString("unit"), rs.getBigDecimal("quantity"),
            rs.getBigDecimal("loss_rate"), rs.getString("substitute_group"),
            (Integer) rs.getObject("substitute_rank"), rs.getString("remark"));

    static final RowMapper<MpsRow> MPS_MAPPER = (rs, i) -> new MpsRow(
            rs.getString("id"), rs.getString("mps_no"), rs.getString("name"),
            rs.getString("plant_id"), rs.getString("period"), rs.getString("status"),
            rs.getString("remark"), rs.getString("created_by"), rs.getString("released_by"),
            rs.getTimestamp("released_at"), rs.getTimestamp("created_at"),
            rs.getTimestamp("updated_at"));

    static final RowMapper<MpsLineRow> MPS_LINE_MAPPER = (rs, i) -> new MpsLineRow(
            rs.getString("id"), rs.getString("mps_id"), rs.getInt("line_no"),
            rs.getString("material_id"), rs.getString("material_code"),
            rs.getString("material_name"), rs.getString("unit"),
            localDate(rs.getDate("demand_date")), rs.getBigDecimal("quantity"),
            rs.getInt("priority"), rs.getString("status"), rs.getString("remark"));

    static final RowMapper<MrpRunRow> MRP_RUN_MAPPER = (rs, i) -> new MrpRunRow(
            rs.getString("id"), rs.getString("run_no"), rs.getString("mps_id"),
            rs.getString("plant_id"), rs.getString("status"), rs.getTimestamp("run_at"),
            rs.getString("run_by"), rs.getInt("demand_count"), rs.getInt("planned_order_count"),
            rs.getString("remark"));

    static final RowMapper<MrpDemandRow> MRP_DEMAND_MAPPER = (rs, i) -> new MrpDemandRow(
            rs.getString("id"), rs.getString("run_id"), rs.getInt("level"),
            rs.getString("material_id"), rs.getString("material_code"),
            rs.getString("material_name"), rs.getString("unit"),
            rs.getBigDecimal("gross_requirement"), rs.getBigDecimal("on_hand_qty"),
            rs.getBigDecimal("in_transit_qty"), rs.getBigDecimal("safety_stock"),
            rs.getBigDecimal("net_requirement"), rs.getBigDecimal("planned_order_qty"),
            localDate(rs.getDate("planned_start_date")),
            localDate(rs.getDate("planned_release_date")), rs.getString("source_type"),
            rs.getString("parent_material_code"), rs.getString("bom_id"));

    static final RowMapper<PlannedOrderRow> PLANNED_ORDER_MAPPER = (rs, i) -> new PlannedOrderRow(
            rs.getString("id"), rs.getString("run_id"), rs.getString("order_no"),
            rs.getString("material_id"), rs.getString("material_code"),
            rs.getString("material_name"), rs.getString("unit"), rs.getString("order_type"),
            rs.getBigDecimal("quantity"), localDate(rs.getDate("start_date")),
            localDate(rs.getDate("due_date")), rs.getString("status"),
            rs.getString("source_type"), rs.getString("source_ref"));

    static final RowMapper<CapacityLoadRow> CAPACITY_LOAD_MAPPER =
            (rs, i) -> new CapacityLoadRow(rs.getString("id"), rs.getString("plant_id"),
                    rs.getString("work_center_id"), rs.getString("work_center_code"),
                    rs.getString("work_center_name"), localDate(rs.getDate("load_date")),
                    rs.getBigDecimal("required_minutes"), rs.getBigDecimal("available_minutes"),
                    rs.getBigDecimal("load_rate"), rs.getString("source_type"),
                    rs.getString("source_ref"));

    static final RowMapper<ScheduleRow> SCHEDULE_MAPPER = (rs, i) -> new ScheduleRow(
            rs.getString("id"), rs.getString("schedule_no"), rs.getString("plant_id"),
            rs.getString("order_id"), rs.getString("order_no"), rs.getString("material_id"),
            rs.getString("material_code"), rs.getString("material_name"),
            rs.getInt("operation_seq"), rs.getString("operation_code"),
            rs.getString("operation_name"), rs.getString("work_center_id"),
            rs.getString("work_center_code"), rs.getString("work_center_name"),
            rs.getTimestamp("planned_start"), rs.getTimestamp("planned_end"),
            rs.getBigDecimal("required_minutes"), rs.getInt("priority"), rs.getString("status"));

    static final RowMapper<OrderRow> ORDER_MAPPER = (rs, i) -> new OrderRow(
            rs.getString("id"), rs.getString("order_no"), rs.getString("material_id"),
            rs.getString("material_code"), rs.getString("material_name"), rs.getString("unit"),
            rs.getString("plant_id"), rs.getBigDecimal("quantity"), rs.getString("status"),
            localDate(rs.getDate("planned_start_date")),
            localDate(rs.getDate("planned_end_date")), rs.getString("source_type"),
            rs.getString("source_ref"), rs.getString("mps_id"), rs.getString("mrp_run_id"),
            rs.getString("planned_order_id"), rs.getString("released_by"),
            rs.getTimestamp("released_at"), rs.getTimestamp("closed_at"), rs.getString("remark"),
            rs.getTimestamp("created_at"), rs.getTimestamp("updated_at"));

    static final RowMapper<OrderLineRow> ORDER_LINE_MAPPER = (rs, i) -> new OrderLineRow(
            rs.getString("id"), rs.getString("order_id"), rs.getInt("line_no"),
            rs.getString("line_type"), rs.getString("material_id"), rs.getString("material_code"),
            rs.getString("material_name"), rs.getString("unit"), rs.getBigDecimal("required_qty"),
            rs.getBigDecimal("issued_qty"), (Integer) rs.getObject("operation_seq"),
            rs.getString("remark"));

    private static LocalDate localDate(Date date) {
        return date == null ? null : date.toLocalDate();
    }
}
