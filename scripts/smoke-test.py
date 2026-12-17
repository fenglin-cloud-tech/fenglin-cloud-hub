#!/usr/bin/env python3
"""丰麟云枢 P1 冒烟测试：登录 → 选租户 → 工作台 → 待办审批 → 消息已读 → 应用中心 → 费用域 → 审计 → 管理端隔离。"""
import json
import os
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import uuid

USER = 'http://localhost:8080'
ADMIN = 'http://localhost:8090'
WORKBENCH = 'http://localhost:8086'
HCM_HEALTH = os.environ.get('FL_HCM_HEALTH_URL', 'http://localhost:8087')


def call(method, url, token=None, body=None, headers=None):
    request_headers = {'Content-Type': 'application/json'}
    if token:
        request_headers['Authorization'] = f'Bearer {token}'
    if headers:
        request_headers.update(headers)
    data = None if body is None else json.dumps(body).encode()
    request = urllib.request.Request(url, data=data, headers=request_headers, method=method)
    try:
        with urllib.request.urlopen(request, timeout=10) as response:
            return response.status, json.loads(response.read().decode() or '{}')
    except urllib.error.HTTPError as error:
        try:
            payload = json.loads(error.read().decode() or '{}')
        except json.JSONDecodeError:
            payload = {}
        return error.code, payload


def check(name, condition, detail=''):
    if condition:
        print(f'  ✓ {name}')
        return
    print(f'  ✗ {name} {detail}')
    sys.exit(1)


def login(username, password, client='fl-work'):
    status, payload = call('POST', f'{USER}/api/auth/login',
                           body={'username': username, 'password': password, 'clientId': client})
    check(f'登录 {username}', status == 200 and payload.get('data', {}).get('token'),
          f'status={status} body={payload}')
    return payload['data']


def switch_tenant(login_data, tenant_id):
    status, payload = call('POST', f'{USER}/api/auth/switch-tenant', login_data['token'],
                           {'tenantId': tenant_id})
    check(f'切换租户 {tenant_id}', status == 200 and payload['data']['tenantId'] == tenant_id,
          f'status={status} body={payload}')
    return payload['data']


def poll(description, fn, timeout=15):
    deadline = time.time() + timeout
    last = None
    while time.time() < deadline:
        last = fn()
        if last:
            check(description, True)
            return
        time.sleep(0.5)
    check(description, False, f'等待超时，最后结果={last}')


def main():
    print('== 健康检查 ==')
    health_urls = [f'http://localhost:{port}'
                   for port in (8080, 8081, 8082, 8083, 8084, 8085, 8086, 8090)]
    health_urls.append(HCM_HEALTH)
    for base in health_urls:
        status, _ = call('GET', f'{base}/actuator/health')
        check(f'服务 {base} 健康', status == 200)

    print('== 用户端主链 ==')
    zhangsan = login('zhangsan', 'User@12345')
    tenants = [t['tenantId'] for t in zhangsan['tenants']]
    check('登录返回可访问租户', 'tnt_demo' in tenants, str(tenants))

    demo = switch_tenant(zhangsan, 'tnt_demo')
    tenant_token = demo['token']
    check('租户令牌含工作台权限点',
          'workbench:read' in demo['permissions'] and 'workbench:app:subscribe' in demo['permissions'],
          str(demo['permissions']))
    check('员工不含待办审批权限', 'workbench:todo:approve' not in demo['permissions'])

    status, payload = call('GET', f'{USER}/api/expense/employee/me', tenant_token)
    employee = payload.get('data', {})
    check('员工组织信息自动带出', status == 200
          and employee.get('name') == '张三'
          and employee.get('departmentName') == '研发中心'
          and employee.get('costCenter') == 'CC-RD-001'
          and employee.get('canSubmit') is True,
          f'status={status} employee={employee}')
    check('审批人回退到租户管理员', employee.get('approverName') == '租户管理员'
          and employee.get('approverSource') == 'TENANT_ADMIN',
          f'approver={employee.get("approverName")}/{employee.get("approverSource")}')

    status, payload = call('GET', f'{USER}/api/expense/reports', tenant_token)
    check('费用域按租户返回 4 条 mock 数据', status == 200 and len(payload['data']) == 4,
          f'status={status} size={len(payload.get("data", []))}')

    status, payload = call('POST', f'{USER}/api/expense/reports', tenant_token,
                           {'amount': 88.8, 'currency': 'CNY', 'category': 'MEAL'})
    check('提交报销单', status == 200 and payload['data']['status'] == 'PENDING')
    submitted_report_no = payload['data']['reportNo']

    status, payload = call('GET', f'{USER}/api/expense/summary', tenant_token)
    check('费用汇总更新为 5 条', status == 200 and payload['data']['count'] == 5)

    print('== 工作台聚合 ==')
    status, payload = call('GET', f'{USER}/api/workbench/summary', tenant_token)
    summary = payload.get('data', {})
    check('工作台首页统计', status == 200
          and summary.get('tenantId') == 'tnt_demo'
          and summary.get('pendingTodoCount', 0) >= 2
          and summary.get('subscribedAppCount') == 9
          and summary.get('availableAppCount') == 3
          and summary.get('unreadMessageCount', 0) >= 3,
          f'status={status} data={summary}')

    status, payload = call('GET', f'{USER}/api/workbench/todos', tenant_token)
    todo_data = payload.get('data', {})
    check('统一待办列表', status == 200
          and todo_data.get('counts', {}).get('total', 0) >= 3
          and todo_data.get('counts', {}).get('pending', 0) >= 2,
          f'status={status} counts={todo_data.get("counts")}')

    status, payload = call('GET', f'{USER}/api/workbench/todos/td_exp_exp_demo_001', tenant_token)
    todo = payload.get('data', {})
    check('待办详情含字段与时间线', status == 200
          and todo.get('type') == 'EXPENSE_APPROVAL'
          and len(todo.get('detail', {}).get('fields', [])) >= 3
          and len(todo.get('detail', {}).get('timeline', [])) >= 1,
          f'status={status} todo={todo}')

    status, payload = call('POST', f'{USER}/api/workbench/todos/td_sys_demo_001/read', tenant_token)
    check('待办标记已读', status == 200 and payload.get('data', {}).get('unread') is False,
          f'status={status} body={payload}')

    status, payload = call('GET', f'{USER}/api/workbench/messages', tenant_token)
    message_data = payload.get('data', {})
    check('消息列表与未读计数', status == 200
          and message_data.get('counts', {}).get('total', 0) >= 4
          and message_data.get('counts', {}).get('unread', 0) >= 3,
          f'status={status} counts={message_data.get("counts")}')

    status, payload = call('POST', f'{USER}/api/workbench/messages/msg_demo_002/read', tenant_token)
    check('单条消息已读', status == 200 and payload.get('data', {}).get('read') is True,
          f'status={status}')

    status, payload = call('POST', f'{USER}/api/workbench/messages/read-all', tenant_token,
                           {'category': 'ALL'})
    check('全部消息已读', status == 200 and payload.get('data', {}).get('unreadCount') == 0,
          f'status={status} body={payload}')

    status, payload = call('GET', f'{USER}/api/workbench/apps', tenant_token)
    apps = payload.get('data', {})
    check('应用清单 9 已订阅 + 3 未开通', status == 200
          and apps.get('subscribedCount') == 9
          and apps.get('availableCount') == 3
          and len(apps.get('items', [])) == 12,
          f'status={status} counts={apps.get("subscribedCount")}/{apps.get("availableCount")}')
    expense_app = next((a for a in apps.get('subscribed', []) if a['appId'] == 'fl-exp'), {})
    check('费用应用返回工作台跳转地址', expense_app.get('entryPath') == '/apps/expense',
          str(expense_app))

    status, payload = call('POST', f'{USER}/api/workbench/apps/fl-exp/launch', tenant_token)
    check('启动费用应用', status == 200 and payload.get('data', {}).get('entryPath') == '/apps/expense',
          f'status={status} body={payload}')

    status, _ = call('POST', f'{USER}/api/workbench/apps/fl-asset/launch', tenant_token)
    check('未订阅应用禁止启动', status == 403, f'status={status}')

    status, payload = call('POST', f'{USER}/api/workbench/apps/fl-asset/subscribe', tenant_token)
    check('订阅开通未开通应用', status == 200
          and payload.get('data', {}).get('subscription') == 'SUBSCRIBED',
          f'status={status} body={payload}')

    status, _ = call('POST', f'{USER}/api/workbench/apps/fl-asset/subscribe', tenant_token)
    check('重复订阅返回 409', status == 409, f'status={status}')

    status, payload = call('GET', f'{USER}/api/workbench/summary', tenant_token)
    check('订阅后可开通数量更新为 2', status == 200
          and payload.get('data', {}).get('availableAppCount') == 2,
          f'status={status} data={payload.get("data")}')

    print('== 事件驱动：报销提交 → 工作台待办 ==')

    def submitted_todo_visible():
        status, payload = call('GET',
                               f'{USER}/api/workbench/todos?keyword={submitted_report_no}',
                               tenant_token)
        return status == 200 and payload.get('data', {}).get('total') == 1

    poll('报销提交事件生成待办', submitted_todo_visible)

    status, payload = call('GET',
                           f'{USER}/api/workbench/todos?keyword={submitted_report_no}',
                           tenant_token)
    submitted_todo = (payload.get('data', {}).get('items') or [{}])[0]
    check('待办展示申请人/部门/金额/审批人', status == 200
          and submitted_todo.get('applicant') == '张三'
          and submitted_todo.get('department') == '研发中心'
          and float(submitted_todo.get('amount') or 0) == 88.8
          and submitted_todo.get('approver', {}).get('name') == '租户管理员',
          f'status={status} todo={submitted_todo}')

    status, payload = call('GET', f'{USER}/api/workbench/messages?keyword='
                                  + urllib.parse.quote('费用报销'), tenant_token)
    submitted_messages = payload.get('data', {}).get('items', [])
    check('工作台消息包含申请人部门与金额', status == 200
          and any('研发中心' in m.get('body', '') and '88.8' in m.get('body', '')
                  for m in submitted_messages),
          f'status={status} messages={submitted_messages[:2]}')

    print('== 权限与审批（租户管理员） ==')
    status, _ = call('POST', f'{USER}/api/workbench/todos/td_exp_exp_demo_001/approve',
                     tenant_token, {'comment': '员工无权审批'})
    check('员工审批返回 403', status == 403, f'status={status}')

    tenantadmin = login('tenantadmin', 'Tenant@12345')
    admin_tenant = switch_tenant(tenantadmin, 'tnt_demo')
    manager_token = admin_tenant['token']
    check('租户管理员含审批权限', 'workbench:todo:approve' in admin_tenant['permissions'],
          str(admin_tenant['permissions']))

    status, payload = call('GET',
                           f'{USER}/api/workbench/todos?keyword={submitted_report_no}',
                           manager_token)
    routed_todo = (payload.get('data', {}).get('items') or [{}])[0]
    routed_todo_id = routed_todo.get('id')
    status, payload = call('POST', f'{USER}/api/workbench/todos/{routed_todo_id}/approve',
                           manager_token, {'comment': '组织与审批人校验通过'})
    check('路由审批人处理新报销待办', status == 200
          and payload.get('data', {}).get('status') == 'APPROVED',
          f'status={status} body={payload}')

    status, payload = call('POST', f'{USER}/api/workbench/todos/td_exp_exp_demo_001/approve',
                           manager_token, {'comment': '票据齐全，同意报销'})
    check('待办审批通过', status == 200 and payload.get('data', {}).get('status') == 'APPROVED',
          f'status={status} body={payload}')

    status, _ = call('POST', f'{USER}/api/workbench/todos/td_exp_exp_demo_001/approve',
                     manager_token, {'comment': '重复审批'})
    check('重复审批返回 409', status == 409, f'status={status}')

    def expense_report_approved():
        status, payload = call('GET', f'{USER}/api/expense/reports', manager_token)
        if status != 200:
            return False
        return any(item['id'] == 'exp_demo_001' and item['status'] == 'APPROVED'
                   for item in payload.get('data', []))

    poll('审批结果事件回流费用域', expense_report_approved)

    print('== 租户隔离 ==')
    lisi = login('lisi', 'User@12345')
    second = switch_tenant(lisi, 'tnt_second')
    status, payload = call('GET', f'{USER}/api/expense/reports', second['token'])
    check('第二租户仅见自己的 2 条数据', status == 200 and len(payload['data']) == 2,
          f'status={status} size={len(payload.get("data", []))}')

    status, payload = call('GET', f'{USER}/api/expense/employee/me', second['token'])
    check('第二租户员工组织投影隔离且可提交', status == 200
          and payload.get('data', {}).get('name') == '李四'
          and payload.get('data', {}).get('departmentName') == '制造基地'
          and payload.get('data', {}).get('canSubmit') is True,
          f'status={status} employee={payload.get("data")}')

    status, payload = call('GET', f'{USER}/api/workbench/todos', second['token'])
    check('第二租户工作台待办隔离', status == 200
          and payload.get('data', {}).get('counts', {}).get('total') == 2,
          f'status={status} counts={payload.get("data", {}).get("counts")}')

    status, _ = call('GET', f'{USER}/api/workbench/todos/td_exp_exp_demo_001', second['token'])
    check('跨租户读取待办详情返回 404', status == 404, f'status={status}')

    print('== 事件消费幂等 ==')
    event_id = 'evt_smoke_' + uuid.uuid4().hex[:12]
    report_id = 'exp_smoke_' + uuid.uuid4().hex[:8]
    report_no = 'EXP2026129' + uuid.uuid4().hex[:5].upper()
    envelope = {
        'eventId': event_id,
        'eventType': 'fl.expense.report.submitted',
        'schemaVersion': 1,
        'source': 'fl-biz-expense',
        'tenantId': 'tnt_demo',
        'occurredAt': '2026-12-17T06:00:00Z',
        'payload': {
            'reportId': report_id,
            'reportNo': report_no,
            'tenantId': 'tnt_demo',
            'applicant': '张三',
            'amount': 260.0,
            'currency': 'CNY',
            'category': 'MEAL',
            'status': 'PENDING',
            'submittedAt': '2026-12-17T06:00:00Z'
        }
    }
    internal_headers = {
        'X-FL-User': 'event-relay',
        'X-FL-User-Name': 'event-relay',
        'X-FL-Tenant': 'tnt_demo',
        'X-FL-Event-Topic': 'fl.expense.report.submitted'
    }
    status, payload = call('POST', f'{WORKBENCH}/internal/events', body=envelope,
                           headers=internal_headers)
    check('首次事件投递被处理', status == 200 and payload.get('data', {}).get('handled') is True,
          f'status={status} body={payload}')

    status, payload = call('POST', f'{WORKBENCH}/internal/events', body=envelope,
                           headers=internal_headers)
    check('重复事件被幂等跳过', status == 200
          and payload.get('data', {}).get('duplicated') is True,
          f'status={status} body={payload}')

    status, payload = call('GET', f'{USER}/api/workbench/todos?keyword={report_no}', tenant_token)
    check('重复事件只生成一条待办', status == 200
          and payload.get('data', {}).get('total') == 1,
          f'status={status} total={payload.get("data", {}).get("total")}')

    print('== 组织人事（HCM）主链 ==')
    status, payload = call('GET', f'{USER}/api/hcm/org/tree', manager_token)
    tree = payload.get('data', {})
    check('组织架构树', status == 200 and tree.get('departmentCount', 0) >= 3
          and tree.get('employeeCount', 0) >= 10,
          f'status={status} tree={tree}')

    status, payload = call('GET', f'{USER}/api/hcm/employees', manager_token)
    roster = payload.get('data', {})
    check('员工花名册分页', status == 200 and roster.get('total', 0) >= 10
          and len(roster.get('items', [])) >= 10,
          f'status={status} total={roster.get("total")}')

    status, payload = call('GET', f'{USER}/api/hcm/employees?status=PROBATION', manager_token)
    check('按状态筛选试用期员工', status == 200
          and payload.get('data', {}).get('total', 0) >= 1,
          f'status={status} total={payload.get("data", {}).get("total")}')

    status, payload = call('GET', f'{USER}/api/hcm/directory', manager_token)
    check('通讯录按租户返回', status == 200
          and payload.get('data', {}).get('total', 0) >= 10,
          f'status={status} total={payload.get("data", {}).get("total")}')

    employee_no = 'EMP-SMOKE-' + uuid.uuid4().hex[:6].upper()
    username_seed = 'smoke' + uuid.uuid4().hex[:6]
    status, payload = call('POST', f'{USER}/api/hcm/employees', manager_token, {
        'employeeNo': employee_no,
        'name': '冒烟员工',
        'gender': 'FEMALE',
        'mobile': '13800007777',
        'email': f'{username_seed}@fenglin.demo',
        'departmentId': 'dept_demo_hr',
        'positionId': 'pos_demo_hrbp',
        'managerId': 'emp_demo_003',
        'employmentType': 'FULL_TIME',
        'hireDate': '2026-12-18',
        'probationMonths': 3,
        'username': username_seed,
    })
    created = payload.get('data', {}).get('employee', {})
    check('入职并开通 IAM 账号', status == 200 and created.get('status') == 'PROBATION'
          and created.get('iamAccount', {}).get('username'),
          f'status={status} employee={created}')
    employee_id = created.get('id')
    iam_username = created.get('iamAccount', {}).get('username')

    status, payload = call('GET', f'{USER}/api/users', manager_token)
    iam_users = {item['username']: item for item in payload.get('data', [])}
    check('IAM 账号绑定员工且待激活',
          status == 200 and iam_users.get(iam_username, {}).get('status') == 'PENDING',
          f'status={status} user={iam_users.get(iam_username)}')

    status, payload = call('POST', f'{USER}/api/hcm/employees/{employee_id}/regularize',
                           manager_token, {'effectiveDate': '2027-03-18', 'remark': '冒烟转正'})
    check('办理转正', status == 200
          and payload.get('data', {}).get('employee', {}).get('status') == 'ACTIVE',
          f'status={status} body={payload}')

    status, payload = call('POST', f'{USER}/api/hcm/employees/{employee_id}/transfer',
                           manager_token, {
                               'departmentId': 'dept_demo_fin',
                               'positionId': 'pos_demo_finance',
                               'managerId': 'emp_demo_008',
                               'effectiveDate': '2027-04-01',
                               'remark': '冒烟调岗',
                           })
    check('办理调岗', status == 200
          and payload.get('data', {}).get('employee', {}).get('department', {}).get('id')
          == 'dept_demo_fin',
          f'status={status} body={payload}')

    status, payload = call('GET', f'{USER}/api/hcm/employees/{employee_id}/timeline', manager_token)
    check('员工异动时间线', status == 200
          and len(payload.get('data', {}).get('items', [])) >= 3,
          f'status={status} timeline={payload.get("data")}')

    status, payload = call('POST', f'{USER}/api/hcm/employees/{employee_id}/offboard',
                           manager_token, {'leaveDate': '2027-06-30', 'reason': '冒烟测试离职'})
    check('办理离职并停用账号', status == 200
          and payload.get('data', {}).get('employee', {}).get('status') == 'LEFT'
          and payload.get('data', {}).get('employee', {}).get('iamAccount', {}).get('status')
          == 'DISABLED',
          f'status={status} body={payload}')

    status, payload = call('GET', f'{USER}/api/users', manager_token)
    iam_users = {item['username']: item for item in payload.get('data', [])}
    check('离职后 IAM 账号已停用',
          status == 200 and iam_users.get(iam_username, {}).get('status') == 'DISABLED',
          f'status={status} user={iam_users.get(iam_username)}')

    status, payload = call('GET', f'{USER}/api/hcm/employees', tenant_token)
    check('员工自助仅见本人档案', status == 200
          and payload.get('data', {}).get('total') == 1
          and payload['data']['items'][0]['id'] == 'emp_demo_001',
          f'status={status} data={payload.get("data")}')

    status, _ = call('POST', f'{USER}/api/hcm/employees/emp_demo_001/offboard', tenant_token,
                     {'reason': '员工无权办理离职'})
    check('员工无离职权限返回 403', status == 403, f'status={status}')

    status, payload = call('GET', f'{USER}/api/hcm/employees', second['token'])
    check('跨租户员工档案隔离', status == 200
          and payload.get('data', {}).get('total') == 1
          and payload['data']['items'][0]['id'] == 'emp_second_001',
          f'status={status} data={payload.get("data")}')

    print('== 管理端与用户端分离 ==')
    status, _ = call('GET', f'{USER}/api/admin/tenants', zhangsan['token'])
    check('用户端网关拒绝管理接口', status == 403, f'status={status}')

    admin = login('platformadmin', 'Admin@12345', 'fl-admin')
    status, payload = call('GET', f'{ADMIN}/api/admin/tenants', admin['token'])
    check('管理端可查租户清单', status == 200 and len(payload['data']) >= 3,
          f'status={status}')

    status, payload = call('GET', f'{ADMIN}/api/audit/events?limit=50', admin['token'])
    actions = [e['action'] for e in payload.get('data', [])]
    check('审计记录包含报销提交', status == 200 and 'EXPENSE_REPORT_SUBMIT' in actions,
          f'status={status} actions={actions[:8]}')
    check('审计记录包含工作台审批', 'WORKBENCH_TODO_APPROVE' in actions, str(actions[:12]))
    check('审计记录包含登录事件', 'AUTH_LOGIN' in actions, str(actions[:8]))

    print('== 未认证访问 ==')
    status, _ = call('GET', f'{USER}/api/expense/reports')
    check('缺少令牌返回 401', status == 401, f'status={status}')

    status, _ = call('GET', f'{USER}/api/workbench/summary')
    check('工作台缺少令牌返回 401', status == 401, f'status={status}')

    print('\n全部冒烟用例通过。')


if __name__ == '__main__':
    main()
