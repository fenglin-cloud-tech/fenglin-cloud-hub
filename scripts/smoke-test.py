#!/usr/bin/env python3
"""丰麟云枢 P0 冒烟测试：登录 → 选租户 → 工作台数据 → 费用域 → 审计 → 管理端隔离。"""
import json
import sys
import urllib.error
import urllib.request

USER = 'http://localhost:8080'
ADMIN = 'http://localhost:8090'


def call(method, url, token=None, body=None):
    headers = {'Content-Type': 'application/json'}
    if token:
        headers['Authorization'] = f'Bearer {token}'
    data = None if body is None else json.dumps(body).encode()
    request = urllib.request.Request(url, data=data, headers=headers, method=method)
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


def main():
    print('== 健康检查 ==')
    for port in (8080, 8081, 8082, 8083, 8084, 8085, 8090):
        status, _ = call('GET', f'http://localhost:{port}/actuator/health')
        check(f'服务 {port} 健康', status == 200)

    print('== 用户端主链 ==')
    zhangsan = login('zhangsan', 'User@12345')
    tenants = [t['tenantId'] for t in zhangsan['tenants']]
    check('登录返回可访问租户', 'tnt_demo' in tenants, str(tenants))

    status, payload = call('POST', f'{USER}/api/auth/switch-tenant', zhangsan['token'],
                           {'tenantId': 'tnt_demo'})
    check('切换租户签发租户令牌', status == 200 and payload['data']['tenantId'] == 'tnt_demo')
    tenant_token = payload['data']['token']
    check('租户令牌含权限点', 'expense.report.read' in payload['data']['permissions'])

    status, payload = call('GET', f'{USER}/api/expense/reports', tenant_token)
    check('费用域按租户返回 4 条 mock 数据', status == 200 and len(payload['data']) == 4,
          f'status={status} size={len(payload.get("data", []))}')

    status, payload = call('POST', f'{USER}/api/expense/reports', tenant_token,
                           {'amount': 88.8, 'currency': 'CNY', 'category': 'MEAL'})
    check('提交报销单', status == 200 and payload['data']['status'] == 'PENDING')

    status, payload = call('GET', f'{USER}/api/expense/summary', tenant_token)
    check('费用汇总更新为 5 条', status == 200 and payload['data']['count'] == 5)

    print('== 租户隔离 ==')
    lisi = login('lisi', 'User@12345')
    status, payload = call('POST', f'{USER}/api/auth/switch-tenant', lisi['token'],
                           {'tenantId': 'tnt_second'})
    check('李四切换到第二租户', status == 200)
    status, payload = call('GET', f'{USER}/api/expense/reports', payload['data']['token'])
    check('第二租户仅见自己的 2 条数据', status == 200 and len(payload['data']) == 2,
          f'status={status} size={len(payload.get("data", []))}')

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
    check('审计记录包含登录事件', 'AUTH_LOGIN' in actions, str(actions[:8]))

    print('== 未认证访问 ==')
    status, _ = call('GET', f'{USER}/api/expense/reports')
    check('缺少令牌返回 401', status == 401, f'status={status}')

    print('\n全部冒烟用例通过。')


if __name__ == '__main__':
    main()
