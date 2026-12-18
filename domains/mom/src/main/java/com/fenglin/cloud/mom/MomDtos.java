package com.fenglin.cloud.mom;

import java.math.BigDecimal;
import java.util.List;

/**
 * 制造域接口数据传输对象：字段与 ecosystem/contracts/openapi/mom.yaml 一一对应。
 * 数量与工时统一使用 BigDecimal，JSON 序列化为数字。
 */
public final class MomDtos {

    private MomDtos() {
    }

    /** 通用动作请求：审批意见 / 变更原因 / 取消原因。 */
    public record MomActionRequest(String comment, String reason) {
    }

    // ---------------------------------------------------------------- 主数据

    public record Material(String id, String code, String name, String spec, String unit,
                           String category, String categoryLabel, String materialType,
                           String materialTypeLabel, String sourceType, String scmMaterialId,
                           String planningStrategy, int leadDays, BigDecimal safetyStock,
                           String status, String statusLabel, String createdAt) {
    }

    public record MaterialRequest(String code, String name, String spec, String unit, String category,
                                  String materialType, String sourceType, String scmMaterialId,
                                  String planningStrategy, Integer leadDays, BigDecimal safetyStock,
                                  String status) {
    }

    public record Plant(String id, String code, String name, String address, String manager,
                        String status, String createdAt) {
    }

    public record PlantRequest(String code, String name, String address, String manager,
                               String status) {
    }

    public record Workshop(String id, String plantId, String plantCode, String code, String name,
                           String manager, String status, String createdAt) {
    }

    public record WorkshopRequest(String plantId, String code, String name, String manager,
                                  String status) {
    }

    public record WorkCenter(String id, String plantId, String workshopId, String workshopCode,
                             String code, String name, BigDecimal capacityMinutesPerDay,
                             BigDecimal efficiency, String status, String createdAt) {
    }

    public record WorkCenterRequest(String workshopId, String code, String name,
                                    BigDecimal capacityMinutesPerDay, BigDecimal efficiency,
                                    String status) {
    }

    public record CalendarDay(String id, String workCenterId, String calendarDate,
                              BigDecimal availableMinutes, String status, String remark) {
    }

    public record CalendarDayRequest(String calendarDate, BigDecimal availableMinutes, String status,
                                     String remark) {
    }

    public record Inventory(String id, String materialId, String materialCode, String plantId,
                            String warehouseId, BigDecimal onHandQty, BigDecimal inTransitQty,
                            BigDecimal safetyStock, String updatedAt) {
    }

    public record InventorySyncResult(int synced, String source, String message) {
    }

    // ---------------------------------------------------------------- BOM

    public record BomLine(String id, int lineNo, String componentMaterialId, String componentCode,
                          String componentName, String unit, BigDecimal quantity,
                          BigDecimal lossRate, String substituteGroup, int substituteRank,
                          boolean substitute, String remark) {
    }

    public record BomLineInput(String componentMaterialId, String componentCode,
                               String componentName, String unit, BigDecimal quantity,
                               BigDecimal lossRate, String substituteGroup, Integer substituteRank,
                               String remark) {
    }

    public record Bom(String id, String bomNo, String materialId, String materialCode,
                      String materialName, int version, String status, String statusLabel,
                      BigDecimal baseQty, String plantId, String effectiveFrom, String effectiveTo,
                      String description, String createdBy, String releasedBy, String releasedAt,
                      String createdAt, int lineCount, List<BomLine> lines) {
    }

    public record BomRequest(String materialId, String materialCode, String materialName,
                             Integer version, BigDecimal baseQty, String plantId,
                             String effectiveFrom, String effectiveTo, String description,
                             List<BomLineInput> lines) {
    }

    public record BomTreeNode(String materialId, String materialCode, String materialName,
                              String unit, int level, String bomId, int bomVersion,
                              BigDecimal quantityPerParent, BigDecimal lossRate,
                              BigDecimal extendedQuantity, boolean substitute,
                              List<BomTreeNode> children) {
    }

    public record BomTree(String bomId, String materialId, String materialCode, String materialName,
                          int version, List<BomTreeNode> children) {
    }

    // ---------------------------------------------------------------- 工艺路线

    public record OperationParameter(String key, String value, String unit) {
    }

    public record OperationParameterInput(String key, String value, String unit) {
    }

    public record RoutingOperation(String id, int seqNo, String operationCode, String name,
                                   String workCenterId, String workCenterCode,
                                   String workCenterName, BigDecimal setupMinutes,
                                   BigDecimal runMinutesPerUnit, BigDecimal queueMinutes,
                                   BigDecimal standardMinutes, String description,
                                   List<OperationParameter> parameters) {
    }

    public record RoutingOperationInput(Integer seqNo, String operationCode, String name,
                                        String workCenterId, BigDecimal setupMinutes,
                                        BigDecimal runMinutesPerUnit, BigDecimal queueMinutes,
                                        String description,
                                        List<OperationParameterInput> parameters) {
    }

    public record Routing(String id, String routingNo, String materialId, String materialCode,
                          String materialName, int version, String status, String statusLabel,
                          String plantId, String effectiveFrom, String effectiveTo, String description,
                          String releasedBy, String releasedAt, String createdAt,
                          List<RoutingOperation> operations) {
    }

    public record RoutingRequest(String materialId, Integer version, String plantId,
                                 String effectiveFrom, String effectiveTo, String description,
                                 List<RoutingOperationInput> operations) {
    }

    // ---------------------------------------------------------------- 设计变更 ECN

    public record EcnLine(String id, int lineNo, String changeAction, String bomLineId,
                          String componentMaterialId, String componentCode, String componentName,
                          String unit, BigDecimal quantity, BigDecimal lossRate,
                          String substituteGroup, Integer substituteRank, String remark) {
    }

    public record EcnLineInput(String changeAction, String bomLineId, String componentMaterialId,
                               String componentCode, String componentName, String unit,
                               BigDecimal quantity, BigDecimal lossRate, String substituteGroup,
                               Integer substituteRank, String remark) {
    }

    public record Ecn(String id, String ecnNo, String title, String changeReason, String changeType,
                      String materialId, String materialCode, String materialName, String targetBomId,
                      String targetRoutingId, String status, String statusLabel,
                      String effectiveDate, String submittedBy, String submittedAt,
                      String approvedBy, String approvedAt, String rejectReason,
                      String effectiveAt, String createdAt, List<EcnLine> lines) {
    }

    public record EcnRequest(String title, String changeReason, String changeType, String materialId,
                             String targetBomId, String effectiveDate, List<EcnLineInput> lines) {
    }

    // ---------------------------------------------------------------- 主生产计划 MPS

    public record MpsLine(String id, int lineNo, String materialId, String materialCode,
                          String materialName, String unit, String demandDate, BigDecimal quantity,
                          int priority, String status, String remark) {
    }

    public record MpsLineInput(String materialId, String demandDate, BigDecimal quantity,
                               Integer priority, String remark) {
    }

    public record Mps(String id, String mpsNo, String name, String plantId, String period,
                      String status, String statusLabel, String remark, String createdBy,
                      String releasedBy, String releasedAt, String createdAt,
                      BigDecimal totalQuantity, List<MpsLine> lines) {
    }

    public record MpsRequest(String name, String plantId, String period, String remark,
                             List<MpsLineInput> lines) {
    }

    // ---------------------------------------------------------------- MRP

    public record MrpRun(String id, String runNo, String mpsId, String plantId, String status,
                         String runAt, String runBy, int demandCount, int plannedOrderCount,
                         String remark) {
    }

    public record MrpRunRequest(String mpsId, String remark) {
    }

    public record MrpDemand(String id, int level, String materialId, String materialCode,
                            String materialName, String unit, BigDecimal grossRequirement,
                            BigDecimal onHandQty, BigDecimal inTransitQty, BigDecimal safetyStock,
                            BigDecimal netRequirement, BigDecimal plannedOrderQty,
                            String plannedStartDate, String plannedReleaseDate, String sourceType,
                            String parentMaterialCode, String bomId) {
    }

    public record PlannedOrder(String id, String runId, String orderNo, String materialId,
                               String materialCode, String materialName, String unit,
                               String orderType, BigDecimal quantity, String startDate,
                               String dueDate, String status, String statusLabel,
                               String sourceType, String sourceRef) {
    }

    public record MrpRunDetail(MrpRun run, List<MrpDemand> demands, List<PlannedOrder> plannedOrders) {
    }

    // ---------------------------------------------------------------- 产能与 APS

    public record CapacityLoad(String id, String plantId, String workCenterId,
                               String workCenterCode, String workCenterName, String loadDate,
                               BigDecimal requiredMinutes, BigDecimal availableMinutes,
                               BigDecimal loadRate, String sourceType, String sourceRef) {
    }

    public record CapacityLoadRequest(String mpsId, String runId) {
    }

    public record Schedule(String id, String scheduleNo, String plantId, String orderId,
                           String orderNo, String materialId, String materialCode,
                           String materialName, int operationSeq, String operationCode,
                           String operationName, String workCenterId, String workCenterCode,
                           String workCenterName, String plannedStart, String plannedEnd,
                           BigDecimal requiredMinutes, int priority, String status) {
    }

    public record ScheduleRequest(String runId, String priorityRule, String startDate,
                                  Integer horizonDays) {
    }

    public record ScheduleResult(String scheduleNo, String priorityRule, int orderCount,
                                 int operationCount, List<Schedule> items) {
    }

    // ---------------------------------------------------------------- 工单

    public record ProductionOrderLine(String id, int lineNo, String lineType, String materialId,
                                      String materialCode, String materialName, String unit,
                                      BigDecimal requiredQty, BigDecimal issuedQty,
                                      Integer operationSeq, String remark) {
    }

    public record ProductionOrder(String id, String orderNo, String materialId, String materialCode,
                                  String materialName, String unit, String plantId,
                                  BigDecimal quantity, String status, String statusLabel,
                                  String plannedStartDate, String plannedEndDate, String sourceType,
                                  String sourceRef, String mpsId, String mrpRunId,
                                  String plannedOrderId, String releasedBy, String releasedAt,
                                  String remark, String createdAt,
                                  List<ProductionOrderLine> lines) {
    }

    public record ProductionOrderRequest(String plannedOrderId, String materialId, String plantId,
                                         BigDecimal quantity, String plannedStartDate,
                                         String plannedEndDate, String remark) {
    }
}
