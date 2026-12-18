<script setup>
import { reactive, ref } from 'vue'
import { PAYMENT_TERMS, SUPPLIER_CATEGORIES, SUPPLIER_GRADES } from '../../constants'

const props = defineProps({
  supplier: { type: Object, default: null },
  buyers: { type: Array, default: () => [] },
  submitHandler: { type: Function, required: true }
})

const emit = defineEmits(['close', 'submitted'])

const editing = Boolean(props.supplier?.id)

const form = reactive({
  name: props.supplier?.name || '',
  shortName: props.supplier?.shortName || '',
  category: props.supplier?.category || 'RAW',
  grade: props.supplier?.grade || 'C',
  buyer: props.supplier?.buyer || (props.buyers[0] || ''),
  paymentTerm: props.supplier?.paymentTerm || 'NET_30',
  taxNo: props.supplier?.taxNo || '',
  establishedAt: props.supplier?.establishedAt || '',
  registeredCapital: props.supplier?.registeredCapital || 0,
  address: props.supplier?.address || '',
  website: props.supplier?.website || '',
  contactName: props.supplier?.contact?.name || '',
  contactTitle: props.supplier?.contact?.title || '',
  contactPhone: props.supplier?.contact?.phone || '',
  contactEmail: props.supplier?.contact?.email || '',
  bankAccountName: props.supplier?.bank?.accountName || '',
  bankName: props.supplier?.bank?.bankName || '',
  bankAccountNo: props.supplier?.bank?.accountNo || '',
  remark: props.supplier?.remark || '',
  qualifications: (props.supplier?.qualifications || []).map(item => ({ ...item }))
})

const error = ref('')
const saving = ref(false)

function addQualification() {
  form.qualifications.push({
    id: `new_${Date.now()}`,
    name: '',
    type: 'LICENSE',
    issuedAt: '',
    expireAt: '',
    fileName: '',
    fileSize: '',
    fileType: 'pdf',
    status: 'VALID'
  })
}

function removeQualification(index) {
  form.qualifications.splice(index, 1)
}

async function submit() {
  error.value = ''
  if (!form.name.trim()) {
    error.value = '请填写供应商全称'
    return
  }
  if (!form.taxNo.trim()) {
    error.value = '请填写统一社会信用代码'
    return
  }
  if (!form.contactName.trim() || !form.contactPhone.trim()) {
    error.value = '请填写主要联系人姓名与电话'
    return
  }
  const invalidQualification = form.qualifications.find(item => !String(item.name || '').trim())
  if (invalidQualification) {
    error.value = '资质名称不能为空，或删除空行后重试'
    return
  }
  saving.value = true
  try {
    const saved = await props.submitHandler({
      ...form,
      qualifications: form.qualifications.map(item => ({
        name: item.name,
        type: item.type,
        issuedAt: item.issuedAt,
        expireAt: item.expireAt,
        fileName: item.fileName || `${item.name}.pdf`,
        fileSize: item.fileSize || '—',
        fileType: item.fileType,
        status: item.status
      }))
    })
    emit('submitted', saved)
  } catch (e) {
    error.value = e.message || '保存供应商失败'
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <div class="scm-overlay" role="dialog" aria-modal="true" :aria-label="editing ? '编辑供应商' : '新建供应商'">
    <div class="scm-dialog wide">
      <header class="scm-dialog-head">
        <div>
          <h2>{{ editing ? '编辑供应商档案' : '新建供应商' }}</h2>
          <p>档案保存为草稿，提交后进入准入审核；资质仅登记文件元数据，原件由文件服务托管。</p>
        </div>
        <button class="scm-dialog-close" type="button" aria-label="关闭" @click="emit('close')">×</button>
      </header>

      <div class="scm-dialog-body">
        <p v-if="error" class="scm-dialog-error" role="alert">{{ error }}</p>

        <div class="scm-form-section-title">工商信息</div>
        <div class="scm-form-grid">
          <label class="scm-field span-2">
            <span class="scm-field-label scm-required">供应商全称</span>
            <input v-model="form.name" class="scm-input" placeholder="与营业执照一致" />
          </label>
          <label class="scm-field">
            <span class="scm-field-label">简称</span>
            <input v-model="form.shortName" class="scm-input" placeholder="用于单据展示" />
          </label>
          <label class="scm-field">
            <span class="scm-field-label scm-required">统一社会信用代码</span>
            <input v-model="form.taxNo" class="scm-input" placeholder="18 位统一社会信用代码" />
          </label>
          <label class="scm-field">
            <span class="scm-field-label">供应商分类</span>
            <select v-model="form.category" class="scm-select">
              <option v-for="item in SUPPLIER_CATEGORIES" :key="item.value" :value="item.value">{{ item.label }}</option>
            </select>
          </label>
          <label class="scm-field">
            <span class="scm-field-label">分类等级</span>
            <select v-model="form.grade" class="scm-select">
              <option v-for="item in SUPPLIER_GRADES" :key="item.value" :value="item.value">{{ item.label }}</option>
            </select>
          </label>
          <label class="scm-field">
            <span class="scm-field-label">成立日期</span>
            <input v-model="form.establishedAt" class="scm-input" type="date" />
          </label>
          <label class="scm-field">
            <span class="scm-field-label">注册资本（元）</span>
            <input v-model.number="form.registeredCapital" class="scm-input" type="number" min="0" />
          </label>
          <label class="scm-field span-2">
            <span class="scm-field-label">注册地址</span>
            <input v-model="form.address" class="scm-input" placeholder="省 / 市 / 区 / 详细地址" />
          </label>
        </div>

        <div class="scm-form-section-title">联系人</div>
        <div class="scm-form-grid">
          <label class="scm-field">
            <span class="scm-field-label scm-required">联系人</span>
            <input v-model="form.contactName" class="scm-input" />
          </label>
          <label class="scm-field">
            <span class="scm-field-label">职务</span>
            <input v-model="form.contactTitle" class="scm-input" />
          </label>
          <label class="scm-field">
            <span class="scm-field-label scm-required">联系电话</span>
            <input v-model="form.contactPhone" class="scm-input" placeholder="138-0000-0000" />
          </label>
          <label class="scm-field">
            <span class="scm-field-label">邮箱</span>
            <input v-model="form.contactEmail" class="scm-input" type="email" />
          </label>
          <label class="scm-field">
            <span class="scm-field-label">采购员</span>
            <select v-model="form.buyer" class="scm-select">
              <option v-for="item in buyers" :key="item" :value="item">{{ item }}</option>
            </select>
          </label>
          <label class="scm-field">
            <span class="scm-field-label">付款条件</span>
            <select v-model="form.paymentTerm" class="scm-select">
              <option v-for="item in PAYMENT_TERMS" :key="item.value" :value="item.value">{{ item.label }}</option>
            </select>
          </label>
        </div>

        <div class="scm-form-section-title">银行账户</div>
        <div class="scm-form-grid">
          <label class="scm-field span-2">
            <span class="scm-field-label">开户名称</span>
            <input v-model="form.bankAccountName" class="scm-input" placeholder="默认与供应商全称一致" />
          </label>
          <label class="scm-field">
            <span class="scm-field-label">开户银行</span>
            <input v-model="form.bankName" class="scm-input" />
          </label>
          <label class="scm-field">
            <span class="scm-field-label">银行账号</span>
            <input v-model="form.bankAccountNo" class="scm-input" />
          </label>
        </div>

        <div class="scm-form-section-title">
          资质附件元数据
          <button class="scm-btn small" type="button" @click="addQualification">添加资质</button>
        </div>
        <div v-if="!form.qualifications.length" class="scm-empty-inline" style="margin-bottom: 10px;">
          尚未登记资质；提交准入审核前至少需要一条营业执照元数据。
        </div>
        <div v-for="(item, index) in form.qualifications" :key="item.id" class="scm-qualification-row">
          <input v-model="item.name" class="scm-input" placeholder="资质名称" aria-label="资质名称" />
          <input v-model="item.fileName" class="scm-input" placeholder="文件名（元数据）" aria-label="资质文件名" />
          <input v-model="item.issuedAt" class="scm-input" type="date" aria-label="发证日期" />
          <input v-model="item.expireAt" class="scm-input" type="date" aria-label="到期日期" />
          <select v-model="item.status" class="scm-select" aria-label="资质状态">
            <option value="VALID">有效</option>
            <option value="EXPIRING">临期</option>
            <option value="EXPIRED">已过期</option>
          </select>
          <button class="scm-btn small danger" type="button" @click="removeQualification(index)">删除</button>
        </div>

        <div class="scm-form-section-title">备注</div>
        <label class="scm-field">
          <textarea v-model="form.remark" class="scm-textarea" placeholder="准入背景、合作范围或其他说明" />
        </label>
      </div>

      <footer class="scm-dialog-foot">
        <span class="scm-muted" style="font-size: 11px;">保存后状态为「草稿」，可继续补充资质后提交准入审核。</span>
        <div class="scm-dialog-actions">
          <button class="scm-btn" type="button" @click="emit('close')">取消</button>
          <button class="scm-btn primary" type="button" :disabled="saving" @click="submit">
            {{ saving ? '保存中…' : (editing ? '保存修改' : '保存草稿') }}
          </button>
        </div>
      </footer>
    </div>
  </div>
</template>
