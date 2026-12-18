package com.fenglin.cloud.mom;

import com.fenglin.cloud.common.api.ApiResponse;
import com.fenglin.cloud.common.security.RequirePermission;
import com.fenglin.cloud.mom.MomDtos.Bom;
import com.fenglin.cloud.mom.MomDtos.BomLine;
import com.fenglin.cloud.mom.MomDtos.BomRequest;
import com.fenglin.cloud.mom.MomDtos.BomTree;
import com.fenglin.cloud.mom.MomDtos.CalendarDay;
import com.fenglin.cloud.mom.MomDtos.CalendarDayRequest;
import com.fenglin.cloud.mom.MomDtos.CapacityLoad;
import com.fenglin.cloud.mom.MomDtos.CapacityLoadRequest;
import com.fenglin.cloud.mom.MomDtos.Ecn;
import com.fenglin.cloud.mom.MomDtos.EcnRequest;
import com.fenglin.cloud.mom.MomDtos.Inventory;
import com.fenglin.cloud.mom.MomDtos.InventorySyncResult;
import com.fenglin.cloud.mom.MomDtos.Material;
import com.fenglin.cloud.mom.MomDtos.MaterialRequest;
import com.fenglin.cloud.mom.MomDtos.MomActionRequest;
import com.fenglin.cloud.mom.MomDtos.Mps;
import com.fenglin.cloud.mom.MomDtos.MpsLineInput;
import com.fenglin.cloud.mom.MomDtos.MpsRequest;
import com.fenglin.cloud.mom.MomDtos.MrpRun;
import com.fenglin.cloud.mom.MomDtos.MrpRunDetail;
import com.fenglin.cloud.mom.MomDtos.MrpRunRequest;
import com.fenglin.cloud.mom.MomDtos.Plant;
import com.fenglin.cloud.mom.MomDtos.PlantRequest;
import com.fenglin.cloud.mom.MomDtos.ProductionOrder;
import com.fenglin.cloud.mom.MomDtos.ProductionOrderRequest;
import com.fenglin.cloud.mom.MomDtos.Routing;
import com.fenglin.cloud.mom.MomDtos.RoutingRequest;
import com.fenglin.cloud.mom.MomDtos.Schedule;
import com.fenglin.cloud.mom.MomDtos.ScheduleRequest;
import com.fenglin.cloud.mom.MomDtos.ScheduleResult;
import com.fenglin.cloud.mom.MomDtos.WorkCenter;
import com.fenglin.cloud.mom.MomDtos.WorkCenterRequest;
import com.fenglin.cloud.mom.MomDtos.Workshop;
import com.fenglin.cloud.mom.MomDtos.WorkshopRequest;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/**
 * 丰麟云制造对外接口，契约见 ecosystem/contracts/openapi/mom.yaml。
 * 权限点：mom:bom:read/write/release（工艺与 BOM，含主数据与 ECN）、
 * mom:plan:read/write/run（主生产计划、MRP、产能与 APS、工单）。
 */
@RestController
@RequestMapping("/api/mom")
public class MomController {

    private final MomMasterDataService masterDataService;
    private final MomBomService bomService;
    private final MomRoutingService routingService;
    private final MomEcnService ecnService;
    private final MomPlanningService planningService;
    private final MomMrpService mrpService;
    private final MomCapacityService capacityService;
    private final MomWorkOrderService workOrderService;
    private final ScmSnapshotClient scmSnapshotClient;

    public MomController(MomMasterDataService masterDataService, MomBomService bomService,
                         MomRoutingService routingService, MomEcnService ecnService,
                         MomPlanningService planningService, MomMrpService mrpService,
                         MomCapacityService capacityService, MomWorkOrderService workOrderService,
                         ScmSnapshotClient scmSnapshotClient) {
        this.masterDataService = masterDataService;
        this.bomService = bomService;
        this.routingService = routingService;
        this.ecnService = ecnService;
        this.planningService = planningService;
        this.mrpService = mrpService;
        this.capacityService = capacityService;
        this.workOrderService = workOrderService;
        this.scmSnapshotClient = scmSnapshotClient;
    }

    // ---------------------------------------------------------------- 主数据

    @GetMapping("/materials")
    @RequirePermission({"mom:bom:read"})
    public ApiResponse<List<Material>> materials(@RequestParam(required = false) String keyword,
                                                 @RequestParam(required = false) String category,
                                                 @RequestParam(required = false) String materialType,
                                                 @RequestParam(required = false) String status) {
        return ApiResponse.ok(masterDataService.materials(keyword, category, materialType, status));
    }

    @GetMapping("/materials/{materialId}")
    @RequirePermission({"mom:bom:read"})
    public ApiResponse<Material> material(@PathVariable String materialId) {
        return ApiResponse.ok(masterDataService.material(materialId));
    }

    @PostMapping("/materials")
    @RequirePermission({"mom:bom:write"})
    public ApiResponse<Material> createMaterial(@RequestBody MaterialRequest request) {
        return ApiResponse.ok(masterDataService.createMaterial(request));
    }

    @PutMapping("/materials/{materialId}")
    @RequirePermission({"mom:bom:write"})
    public ApiResponse<Material> updateMaterial(@PathVariable String materialId,
                                                @RequestBody MaterialRequest request) {
        return ApiResponse.ok(masterDataService.updateMaterial(materialId, request));
    }

    @GetMapping("/plants")
    @RequirePermission({"mom:bom:read"})
    public ApiResponse<List<Plant>> plants(@RequestParam(required = false) String keyword,
                                           @RequestParam(required = false) String status) {
        return ApiResponse.ok(masterDataService.plants(keyword, status));
    }

    @PostMapping("/plants")
    @RequirePermission({"mom:bom:write"})
    public ApiResponse<Plant> createPlant(@RequestBody PlantRequest request) {
        return ApiResponse.ok(masterDataService.createPlant(request));
    }

    @GetMapping("/workshops")
    @RequirePermission({"mom:bom:read"})
    public ApiResponse<List<Workshop>> workshops(@RequestParam(required = false) String plantId,
                                                 @RequestParam(required = false) String keyword) {
        return ApiResponse.ok(masterDataService.workshops(plantId, keyword));
    }

    @PostMapping("/workshops")
    @RequirePermission({"mom:bom:write"})
    public ApiResponse<Workshop> createWorkshop(@RequestBody WorkshopRequest request) {
        return ApiResponse.ok(masterDataService.createWorkshop(request));
    }

    @GetMapping("/work-centers")
    @RequirePermission({"mom:bom:read"})
    public ApiResponse<List<WorkCenter>> workCenters(
            @RequestParam(required = false) String workshopId,
            @RequestParam(required = false) String plantId,
            @RequestParam(required = false) String keyword) {
        return ApiResponse.ok(masterDataService.workCenters(workshopId, plantId, keyword));
    }

    @PostMapping("/work-centers")
    @RequirePermission({"mom:bom:write"})
    public ApiResponse<WorkCenter> createWorkCenter(@RequestBody WorkCenterRequest request) {
        return ApiResponse.ok(masterDataService.createWorkCenter(request));
    }

    @GetMapping("/work-centers/{workCenterId}/calendar")
    @RequirePermission({"mom:bom:read"})
    public ApiResponse<List<CalendarDay>> calendar(@PathVariable String workCenterId,
                                                   @RequestParam(required = false) String from,
                                                   @RequestParam(required = false) String to) {
        return ApiResponse.ok(masterDataService.calendar(workCenterId, from, to));
    }

    @PostMapping("/work-centers/{workCenterId}/calendar")
    @RequirePermission({"mom:bom:write"})
    public ApiResponse<CalendarDay> upsertCalendarDay(@PathVariable String workCenterId,
                                                      @RequestBody CalendarDayRequest request) {
        return ApiResponse.ok(masterDataService.upsertCalendarDay(workCenterId, request));
    }

    @GetMapping("/inventory")
    @RequirePermission({"mom:plan:read"})
    public ApiResponse<List<Inventory>> inventory(@RequestParam(required = false) String plantId,
                                                  @RequestParam(required = false) String materialId) {
        return ApiResponse.ok(masterDataService.inventory(plantId, materialId));
    }

    /**
     * 从 SCM 只读内部接口同步库存/在途快照（未配置 SCM 地址时返回本地模式）。
     */
    @PostMapping("/inventory/sync")
    @RequirePermission({"mom:plan:write"})
    public ApiResponse<InventorySyncResult> syncInventory(@RequestBody(required = false) String body) {
        return ApiResponse.ok(scmSnapshotClient.sync());
    }

    // ---------------------------------------------------------------- BOM

    @GetMapping("/boms")
    @RequirePermission({"mom:bom:read"})
    public ApiResponse<List<Bom>> boms(@RequestParam(required = false) String keyword,
                                       @RequestParam(required = false) String materialId,
                                       @RequestParam(required = false) String status) {
        return ApiResponse.ok(bomService.boms(keyword, materialId, status));
    }

    @GetMapping("/boms/{bomId}")
    @RequirePermission({"mom:bom:read"})
    public ApiResponse<Bom> bom(@PathVariable String bomId) {
        return ApiResponse.ok(bomService.bom(bomId));
    }

    @GetMapping("/boms/{bomId}/lines")
    @RequirePermission({"mom:bom:read"})
    public ApiResponse<List<BomLine>> bomLines(@PathVariable String bomId) {
        return ApiResponse.ok(bomService.lines(bomId));
    }

    @GetMapping("/boms/{bomId}/tree")
    @RequirePermission({"mom:bom:read"})
    public ApiResponse<BomTree> bomTree(@PathVariable String bomId,
                                        @RequestParam(required = false) String maxLevel) {
        Integer level = maxLevel == null || maxLevel.isBlank() ? null : Integer.valueOf(maxLevel);
        return ApiResponse.ok(bomService.tree(bomId, level));
    }

    @PostMapping("/boms")
    @RequirePermission({"mom:bom:write"})
    public ApiResponse<Bom> createBom(@RequestBody BomRequest request) {
        return ApiResponse.ok(bomService.create(request));
    }

    @PutMapping("/boms/{bomId}")
    @RequirePermission({"mom:bom:write"})
    public ApiResponse<Bom> updateBom(@PathVariable String bomId, @RequestBody BomRequest request) {
        return ApiResponse.ok(bomService.update(bomId, request));
    }

    @PostMapping("/boms/{bomId}/release")
    @RequirePermission({"mom:bom:release"})
    public ApiResponse<Bom> releaseBom(@PathVariable String bomId) {
        return ApiResponse.ok(bomService.release(bomId));
    }

    @PostMapping("/boms/{bomId}/obsolete")
    @RequirePermission({"mom:bom:release"})
    public ApiResponse<Bom> obsoleteBom(@PathVariable String bomId) {
        return ApiResponse.ok(bomService.obsolete(bomId));
    }

    // ---------------------------------------------------------------- 工艺路线

    @GetMapping("/routings")
    @RequirePermission({"mom:bom:read"})
    public ApiResponse<List<Routing>> routings(@RequestParam(required = false) String keyword,
                                               @RequestParam(required = false) String materialId,
                                               @RequestParam(required = false) String status) {
        return ApiResponse.ok(routingService.routings(keyword, materialId, status));
    }

    @GetMapping("/routings/{routingId}")
    @RequirePermission({"mom:bom:read"})
    public ApiResponse<Routing> routing(@PathVariable String routingId) {
        return ApiResponse.ok(routingService.routing(routingId));
    }

    @PostMapping("/routings")
    @RequirePermission({"mom:bom:write"})
    public ApiResponse<Routing> createRouting(@RequestBody RoutingRequest request) {
        return ApiResponse.ok(routingService.create(request));
    }

    @PutMapping("/routings/{routingId}")
    @RequirePermission({"mom:bom:write"})
    public ApiResponse<Routing> updateRouting(@PathVariable String routingId,
                                              @RequestBody RoutingRequest request) {
        return ApiResponse.ok(routingService.update(routingId, request));
    }

    @PostMapping("/routings/{routingId}/release")
    @RequirePermission({"mom:bom:release"})
    public ApiResponse<Routing> releaseRouting(@PathVariable String routingId) {
        return ApiResponse.ok(routingService.release(routingId));
    }

    // ---------------------------------------------------------------- 设计变更 ECN

    @GetMapping("/ecns")
    @RequirePermission({"mom:bom:read"})
    public ApiResponse<List<Ecn>> ecns(@RequestParam(required = false) String keyword,
                                       @RequestParam(required = false) String status) {
        return ApiResponse.ok(ecnService.ecns(keyword, status));
    }

    @GetMapping("/ecns/{ecnId}")
    @RequirePermission({"mom:bom:read"})
    public ApiResponse<Ecn> ecn(@PathVariable String ecnId) {
        return ApiResponse.ok(ecnService.ecn(ecnId));
    }

    @PostMapping("/ecns")
    @RequirePermission({"mom:bom:write"})
    public ApiResponse<Ecn> createEcn(@RequestBody EcnRequest request) {
        return ApiResponse.ok(ecnService.create(request));
    }

    @PostMapping("/ecns/{ecnId}/submit")
    @RequirePermission({"mom:bom:write"})
    public ApiResponse<Ecn> submitEcn(@PathVariable String ecnId,
                                      @RequestBody(required = false) MomActionRequest request) {
        return ApiResponse.ok(ecnService.submit(ecnId, request));
    }

    @PostMapping("/ecns/{ecnId}/approve")
    @RequirePermission({"mom:bom:release"})
    public ApiResponse<Ecn> approveEcn(@PathVariable String ecnId,
                                       @RequestBody(required = false) MomActionRequest request) {
        return ApiResponse.ok(ecnService.approve(ecnId, request));
    }

    @PostMapping("/ecns/{ecnId}/reject")
    @RequirePermission({"mom:bom:release"})
    public ApiResponse<Ecn> rejectEcn(@PathVariable String ecnId,
                                      @RequestBody(required = false) MomActionRequest request) {
        return ApiResponse.ok(ecnService.reject(ecnId, request));
    }

    @PostMapping("/ecns/{ecnId}/apply")
    @RequirePermission({"mom:bom:release"})
    public ApiResponse<Ecn> applyEcn(@PathVariable String ecnId) {
        return ApiResponse.ok(ecnService.apply(ecnId));
    }

    // ---------------------------------------------------------------- 主生产计划 MPS

    @GetMapping("/mps")
    @RequirePermission({"mom:plan:read"})
    public ApiResponse<List<Mps>> mpsList(@RequestParam(required = false) String keyword,
                                          @RequestParam(required = false) String status,
                                          @RequestParam(required = false) String plantId) {
        return ApiResponse.ok(planningService.mpsList(keyword, status, plantId));
    }

    @GetMapping("/mps/{mpsId}")
    @RequirePermission({"mom:plan:read"})
    public ApiResponse<Mps> mps(@PathVariable String mpsId) {
        return ApiResponse.ok(planningService.mps(mpsId));
    }

    @PostMapping("/mps")
    @RequirePermission({"mom:plan:write"})
    public ApiResponse<Mps> createMps(@RequestBody MpsRequest request) {
        return ApiResponse.ok(planningService.create(request));
    }

    @PostMapping("/mps/{mpsId}/lines")
    @RequirePermission({"mom:plan:write"})
    public ApiResponse<Mps> addMpsLines(@PathVariable String mpsId,
                                        @RequestBody List<MpsLineInput> lines) {
        return ApiResponse.ok(planningService.addLines(mpsId, lines));
    }

    @PostMapping("/mps/{mpsId}/release")
    @RequirePermission({"mom:plan:write"})
    public ApiResponse<Mps> releaseMps(@PathVariable String mpsId) {
        return ApiResponse.ok(planningService.release(mpsId));
    }

    @PostMapping("/mps/{mpsId}/close")
    @RequirePermission({"mom:plan:write"})
    public ApiResponse<Mps> closeMps(@PathVariable String mpsId) {
        return ApiResponse.ok(planningService.close(mpsId));
    }

    // ---------------------------------------------------------------- MRP / 产能 / APS

    @GetMapping("/mrp/runs")
    @RequirePermission({"mom:plan:read"})
    public ApiResponse<List<MrpRun>> mrpRuns(@RequestParam(required = false) String mpsId) {
        return ApiResponse.ok(mrpService.runs(mpsId));
    }

    @GetMapping("/mrp/runs/{runId}")
    @RequirePermission({"mom:plan:read"})
    public ApiResponse<MrpRunDetail> mrpRun(@PathVariable String runId) {
        return ApiResponse.ok(mrpService.runDetail(runId));
    }

    @PostMapping("/mrp/runs")
    @RequirePermission({"mom:plan:run"})
    public ApiResponse<MrpRunDetail> runMrp(@RequestBody MrpRunRequest request) {
        return ApiResponse.ok(mrpService.run(request));
    }

    @GetMapping("/capacity/loads")
    @RequirePermission({"mom:plan:read"})
    public ApiResponse<List<CapacityLoad>> capacityLoads(
            @RequestParam(required = false) String runId,
            @RequestParam(required = false) String plantId) {
        return ApiResponse.ok(capacityService.loads(runId, plantId));
    }

    @PostMapping("/capacity/loads")
    @RequirePermission({"mom:plan:run"})
    public ApiResponse<List<CapacityLoad>> computeCapacityLoads(
            @RequestBody CapacityLoadRequest request) {
        return ApiResponse.ok(capacityService.computeLoads(request));
    }

    @GetMapping("/schedules")
    @RequirePermission({"mom:plan:read"})
    public ApiResponse<List<Schedule>> schedules(@RequestParam(required = false) String runId,
                                                 @RequestParam(required = false) String scheduleNo) {
        return ApiResponse.ok(capacityService.schedules(runId, scheduleNo));
    }

    @PostMapping("/schedules")
    @RequirePermission({"mom:plan:run"})
    public ApiResponse<ScheduleResult> schedule(@RequestBody ScheduleRequest request) {
        return ApiResponse.ok(capacityService.schedule(request));
    }

    // ---------------------------------------------------------------- 生产工单

    @GetMapping("/production-orders")
    @RequirePermission({"mom:plan:read"})
    public ApiResponse<List<ProductionOrder>> productionOrders(
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String plantId) {
        return ApiResponse.ok(workOrderService.orders(keyword, status, plantId));
    }

    @GetMapping("/production-orders/{orderId}")
    @RequirePermission({"mom:plan:read"})
    public ApiResponse<ProductionOrder> productionOrder(@PathVariable String orderId) {
        return ApiResponse.ok(workOrderService.order(orderId));
    }

    @PostMapping("/production-orders")
    @RequirePermission({"mom:plan:write"})
    public ApiResponse<ProductionOrder> createProductionOrder(
            @RequestBody ProductionOrderRequest request) {
        return ApiResponse.ok(workOrderService.create(request));
    }

    @PostMapping("/production-orders/{orderId}/release")
    @RequirePermission({"mom:plan:write"})
    public ApiResponse<ProductionOrder> releaseProductionOrder(@PathVariable String orderId) {
        return ApiResponse.ok(workOrderService.release(orderId));
    }

    @PostMapping("/production-orders/{orderId}/cancel")
    @RequirePermission({"mom:plan:write"})
    public ApiResponse<ProductionOrder> cancelProductionOrder(
            @PathVariable String orderId,
            @RequestBody(required = false) MomActionRequest request) {
        return ApiResponse.ok(workOrderService.cancel(orderId, request));
    }
}
