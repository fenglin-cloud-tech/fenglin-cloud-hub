package com.fenglin.cloud.hcm;

import org.springframework.stereotype.Component;

import java.util.LinkedHashMap;
import java.util.Map;

/**
 * 组织人事字典快照：一次数据范围解析内统一加载部门/岗位/法人/员工姓名，
 * 避免列表映射时逐行回查数据库。
 */
@Component
public class HcmLookup {

    private final HcmRepository repository;

    public HcmLookup(HcmRepository repository) {
        this.repository = repository;
    }

    public Snapshot load(String tenantId) {
        Map<String, HcmRepository.DepartmentRow> departments = new LinkedHashMap<>();
        repository.findDepartments(tenantId).forEach(row -> departments.put(row.id(), row));
        Map<String, HcmRepository.PositionRow> positions = new LinkedHashMap<>();
        repository.findPositions(tenantId).forEach(row -> positions.put(row.id(), row));
        Map<String, HcmRepository.LegalEntityRow> legalEntities = new LinkedHashMap<>();
        repository.findLegalEntities(tenantId).forEach(row -> legalEntities.put(row.id(), row));
        return new Snapshot(tenantId, departments, positions, legalEntities,
                repository.findAllEmployeeNames(tenantId));
    }

    public record Snapshot(String tenantId,
                           Map<String, HcmRepository.DepartmentRow> departments,
                           Map<String, HcmRepository.PositionRow> positions,
                           Map<String, HcmRepository.LegalEntityRow> legalEntities,
                           Map<String, HcmRepository.EmployeeNameRow> employees) {
    }
}
