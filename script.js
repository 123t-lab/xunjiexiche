/**
 * 版权所有 (c) 2024 邢台蔚络科技有限公司
 * 保留所有权利
 * 
 * 本软件及相关文档文件（以下简称"软件"）的版权归邢台蔚络科技有限公司所有。
 * 未经事先书面许可，任何人不得将本软件用于商业用途。
 * 
 * 本软件按"原样"提供，不提供任何形式的明示或暗示担保。
 */

// 劫持 localStorage → 存本地文件
if (window.localStorageReal == null) {
    window.localStorageReal = window.localStorage;
    window.localStorage = {
        getItem(key) {
            return getData(key);
        },
        setItem(key, value) {
            setData(key, value);
        },
        removeItem(key) {
            setData(key, null);
        },
        clear() { } // 禁止清空，保护数据
    };
}
const INITIAL_AMOUNT = 100;
const USE_COUNT = 1;
const RATE = 0.1;
let editingMemberId = null;
let usingMemberId = null;
let rechargingMemberId = null;
let editingProductId = null;

// 分页相关变量
let currentMemberPage = 1;
let currentProductPage = 1;
let currentDailySalesPage = 1;
let currentMemberUsagePage = 1;
let currentMonthlyProductPage = 1;
let currentMonthlyMemberPage = 1;
let currentOutboundRecordsPage = 1;
const pageSize = 10;

// 商品分类相关变量
let currentProductCategory = 'all';

// 月度统计相关变量
let currentStatisticsMonth = '';

// 页面加载时显示当前用户名
window.onload = function () {
    const currentUser = sessionStorage.getItem('currentUser');
    if (currentUser) {
        const userElement = document.getElementById('currentUser');
        if (userElement) {
            userElement.textContent = currentUser;
        }
    }
    
    // 初始化会员登记表单
    initMemberRegisterForm();
};

// 初始化会员登记表单
function initMemberRegisterForm() {
    // 充值金额和充值次数现在是独立的，不需要自动计算
    // 用户可以自由输入充值金额和充值次数
}

// 退出登录
function logout() {
    if (confirm('确定要退出登录吗？')) {
        sessionStorage.removeItem('isLoggedIn');
        sessionStorage.removeItem('currentUser');
        window.location.href = 'login.html';
    }
}

// 加载月度统计数据
function loadMonthlyStatistics() {
    const stats = localStorage.getItem('monthlyStatistics');
    return stats ? JSON.parse(stats) : {};
}

// 保存月度统计数据
function saveMonthlyStatistics(stats) {
    localStorage.setItem('monthlyStatistics', JSON.stringify(stats));
}

// 获取当前年月字符串 (格式: 2024-03)
function getCurrentYearMonth() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    return `${year}-${month}`;
}

// 获取或创建当月统计数据
function getOrCreateMonthlyStats(yearMonth) {
    const stats = loadMonthlyStatistics();
    if (!stats[yearMonth]) {
        stats[yearMonth] = {
            yearMonth: yearMonth,
            productSales: [], // 商品销售记录
            memberUsage: [],  // 会员使用记录
            totalSales: 0,    // 总销售额
            totalQuantity: 0, // 总销售数量
            totalMemberConsumption: 0, // 会员费扣除总额
            totalProductConsumption: 0, // 商品消费总额
            activeMemberCount: 0,      // 活跃会员数
            createdAt: new Date().toLocaleString()
        };
    }
    return stats;
}

// 获取当日销售记录
function loadDailySales() {
    const sales = localStorage.getItem('dailySales');
    return sales ? JSON.parse(sales) : [];
}

// 保存当日销售记录
function saveDailySales(sales) {
    localStorage.setItem('dailySales', JSON.stringify(sales));
}

// 记录商品销售到当日统计
function recordProductSaleToDaily(productCode, productName, productCategory, productSize, productPrice, saleType, paymentMethodOrDetails) {
    const sales = loadDailySales();
    const today = new Date().toLocaleDateString();

    // 处理支付方式（支持单一支付和组合支付）
    let paymentMethod;
    let paymentDetails = [];

    if (Array.isArray(paymentMethodOrDetails)) {
        // 组合支付
        paymentDetails = paymentMethodOrDetails;
        // 只有当有多种支付方式时才设置为组合支付
        if (paymentDetails.length > 1) {
            paymentMethod = 'combination';
        } else if (paymentDetails.length === 1) {
            // 只有一种支付方式时，使用该支付方式
            paymentMethod = paymentDetails[0].method;
        } else {
            paymentMethod = 'unknown';
        }
    } else {
        // 单一支付
        paymentMethod = paymentMethodOrDetails;
        paymentDetails = [{ method: paymentMethodOrDetails, amount: productPrice }];
    }

    const saleRecord = {
        id: Date.now(),
        date: today,
        time: new Date().toLocaleTimeString(),
        productCode: productCode,
        productName: productName,
        productCategory: productCategory || '',
        productSize: productSize || '',
        productPrice: productPrice,
        saleType: saleType, // 'member' 或 'nonmember'
        paymentMethod: paymentMethod, // 支付方式
        paymentDetails: paymentDetails, // 支付详情
        timestamp: new Date().toISOString()
    };

    sales.push(saleRecord);
    saveDailySales(sales);
}

// 记录会员支付到当日销售
function recordMemberPaymentToDaily(memberName, memberPhone, amount, paymentDetails) {
    const sales = loadDailySales();
    const today = new Date().toLocaleDateString();

    const saleRecord = {
        id: Date.now(),
        date: today,
        time: new Date().toLocaleTimeString(),
        productCode: '查看商品详情',
        productName: `会员登记 - ${memberName}`,
        productCategory: '会员服务',
        productSize: '',
        productPrice: amount,
        saleType: 'member', // 会员相关
        paymentMethod: paymentDetails.length > 1 ? 'combination' : paymentDetails[0].method, // 支付方式
        paymentDetails: paymentDetails, // 支付详情
        timestamp: new Date().toISOString()
    };

    sales.push(saleRecord);
    saveDailySales(sales);
    
}

// 获取今日销售记录
function getTodaySales() {
    const sales = loadDailySales();
    const today = new Date().toLocaleDateString();
    return sales.filter(sale => sale.date === today);
}

// 记录商品销售到月度统计
function recordProductSaleToMonthlyStats(productCode, productName, productCategory, productSize, productPrice) {
    const yearMonth = getCurrentYearMonth();
    const stats = getOrCreateMonthlyStats(yearMonth);

    // 查找是否已有相同商品的销售记录
    const existingSale = stats[yearMonth].productSales.find(
        sale => sale.productCode === productCode && sale.productName === productName
    );

    if (existingSale) {
        existingSale.quantity += 1;
        existingSale.totalAmount += productPrice;
    } else {
        stats[yearMonth].productSales.push({
            productCode: productCode,
            productName: productName,
            productCategory: productCategory || '',
            productSize: productSize || '',
            productPrice: productPrice,
            quantity: 1,
            totalAmount: productPrice,
            saleDate: new Date().toLocaleString()
        });
    }

    // 更新总计
    stats[yearMonth].totalSales += productPrice;
    stats[yearMonth].totalQuantity += 1;

    saveMonthlyStatistics(stats);
}

// 记录会员使用到月度统计
function recordMemberUsageToMonthlyStats(memberId, memberName, memberPhone, useAmount, productPrice) {
    const yearMonth = getCurrentYearMonth();
    const stats = getOrCreateMonthlyStats(yearMonth);

    // 查找是否已有该会员的使用记录
    const existingUsage = stats[yearMonth].memberUsage.find(
        usage => usage.memberId === memberId
    );

    if (existingUsage) {
        existingUsage.usageCount += 1;
        existingUsage.useAmount += useAmount;      // 扣除的会员费
        existingUsage.productAmount += productPrice; // 购买的商品金额
    } else {
        stats[yearMonth].memberUsage.push({
            memberId: memberId,
            memberName: memberName,
            memberPhone: memberPhone,
            usageCount: 1,
            useAmount: useAmount,           // 扣除的会员费
            productAmount: productPrice,    // 购买的商品金额
            firstUsageDate: new Date().toLocaleString()
        });
    }

    // 更新总计
    stats[yearMonth].totalMemberConsumption += useAmount;  // 会员费扣除总额
    stats[yearMonth].totalProductConsumption += productPrice;  // 商品消费总额
    stats[yearMonth].activeMemberCount = stats[yearMonth].memberUsage.length;

    saveMonthlyStatistics(stats);
}

// 记录会员登记到月度统计
function recordMemberRegistrationToMonthlyStats(memberId, memberName, memberPhone, amount) {
    const yearMonth = getCurrentYearMonth();
    const stats = getOrCreateMonthlyStats(yearMonth);

    // 查找是否已有该会员的使用记录
    const existingUsage = stats[yearMonth].memberUsage.find(
        usage => usage.memberId === memberId
    );

    if (existingUsage) {
        // 如果已有记录，更新登记信息
        existingUsage.registrationAmount = (existingUsage.registrationAmount || 0) + amount;
    } else {
        // 新增会员记录
        stats[yearMonth].memberUsage.push({
            memberId: memberId,
            memberName: memberName,
            memberPhone: memberPhone,
            usageCount: 0,
            useAmount: 0,
            productAmount: 0,
            registrationAmount: amount,    // 会员登记金额
            registrationDate: new Date().toLocaleString()
        });
    }

    // 更新活跃会员数
    stats[yearMonth].activeMemberCount = stats[yearMonth].memberUsage.length;
    
    // 将会员登记金额加到月度总销售额中
    stats[yearMonth].totalSales += amount;

    saveMonthlyStatistics(stats);
}

// 记录会员充值到月度统计
function recordMemberRechargeToMonthlyStats(memberId, memberName, memberPhone, amount) {
    const yearMonth = getCurrentYearMonth();
    const stats = getOrCreateMonthlyStats(yearMonth);

    // 查找是否已有该会员的使用记录
    const existingUsage = stats[yearMonth].memberUsage.find(
        usage => usage.memberId === memberId
    );

    if (existingUsage) {
        // 如果已有记录，更新充值金额
        existingUsage.registrationAmount = (existingUsage.registrationAmount || 0) + amount;
    } else {
        // 新增会员记录
        stats[yearMonth].memberUsage.push({
            memberId: memberId,
            memberName: memberName,
            memberPhone: memberPhone,
            usageCount: 0,
            useAmount: 0,
            productAmount: 0,
            registrationAmount: amount,    // 会员充值金额
            registrationDate: new Date().toLocaleString()
        });
    }

    // 更新活跃会员数
    stats[yearMonth].activeMemberCount = stats[yearMonth].memberUsage.length;
    
    // 将会员充值金额加到月度总销售额中
    stats[yearMonth].totalSales += amount;

    saveMonthlyStatistics(stats);
}

// 获取指定月份的统计数据
function getMonthlyStats(yearMonth) {
    const stats = loadMonthlyStatistics();
    return stats[yearMonth] || null;
}

// 获取所有月份列表
function getAllMonths() {
    const stats = loadMonthlyStatistics();
    return Object.keys(stats).sort().reverse();
}

function loadMembers() {
    const members = localStorage.getItem('members');
    return members ? JSON.parse(members) : [];
}

function saveMembers(members) {
    localStorage.setItem('members', JSON.stringify(members));
    fetch('/add', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(members)
    })
}

// 临时存储会员登记信息
let tempMemberInfo = null;

function addMember() {
    const name = document.getElementById('name').value.trim();
    const phone = document.getElementById('phone').value.trim();
    const birthday = document.getElementById('birthday').value;
    const memberAmount = parseFloat(document.getElementById('memberAmount').value);
    const memberCount = parseInt(document.getElementById('memberCount').value);

    // 获取支付方式
    const selectedPaymentMethod = document.querySelector('input[name="memberPaymentMethod"]:checked').value;

    if (!name) {
        alert('请输入会员姓名');
        return;
    }
    if (!phone) {
        alert('请输入联系电话');
        return;
    }
    if (memberAmount < 0) {
        alert('充值金额不能为负数');
        return;
    }
    if (!memberCount || memberCount <= 0) {
        alert('请输入有效的充值次数');
        return;
    }

    // 处理支付方式
    let paymentDetails = [];

    if (selectedPaymentMethod === 'combination') {
        // 组合支付
        const combinationCheckboxes = document.querySelectorAll('input[name="memberRegisterCombinationPayment"]:checked');
        const selectedCombinationMethods = Array.from(combinationCheckboxes).map(cb => cb.value);

        if (selectedCombinationMethods.length === 0) {
            alert('请选择至少一种组合支付方式');
            return;
        }

        let totalPayment = 0;

        // 构建支付详情并计算总金额
        selectedCombinationMethods.forEach(method => {
            const amountInput = document.getElementById(`memberRegister${method.charAt(0).toUpperCase() + method.slice(1)}Amount`);
            const amount = parseFloat(amountInput.value) || 0;
            if (amount > 0) {
                paymentDetails.push({ method: method, amount: amount });
                totalPayment += amount;
            }
        });

        // 验证总支付金额是否等于会员充值金额
        if (Math.abs(totalPayment - memberAmount) > 0.01) {
            alert(`支付金额总和(${totalPayment.toFixed(2)}元)与会员充值金额(${memberAmount.toFixed(2)}元)不符，请检查！`);
            return;
        }

        // 验证是否至少有一种支付方式有金额
        if (paymentDetails.length === 0) {
            alert('请为至少一种组合支付方式输入金额');
            return;
        }
    } else {
        // 单一支付方式
        paymentDetails.push({ method: selectedPaymentMethod, amount: memberAmount });
    }

    // 直接创建会员（不再赠送商品）
    createMember(name, phone, birthday || '', paymentDetails, memberAmount, memberCount);
    
    // 清空表单（保留充值金额和次数不变）
    document.getElementById('name').value = '';
    document.getElementById('phone').value = '';
    document.getElementById('birthday').value = '';
}

// 创建会员（简化版，不再赠送商品）
function createMember(name, phone, birthday, paymentDetails, memberAmount, memberCount) {
    // 使用手动输入的次数（金额和次数完全独立）
    const count = memberCount;
    
    const members = loadMembers();
    
    // 构建会员历史记录
    const historyRecord = {
        date: new Date().toLocaleString(),
        amount: count,
        balance: count,
        type: 'registration',
        gift: false,
        originalAmount: memberAmount
    };
    
    const newMember = {
        id: Date.now(),
        name: name,
        phone: phone,
        birthday: birthday,
        amount: count,
        status: 'active',
        history: [historyRecord]
    };

    members.push(newMember);
    saveMembers(members);

    // 记录会员支付到当日销售
    try {
        recordMemberPaymentToDaily(name, phone, memberAmount, paymentDetails);
    } catch (e) {
        console.error('记录会员支付失败:', e);
    }

    // 记录会员登记到月度统计
    try {
        recordMemberRegistrationToMonthlyStats(newMember.id, name, phone, memberAmount);
    } catch (e) {
        console.error('记录月度统计失败:', e);
    }

    // 重置支付方式
    try {
        document.querySelector('input[name="memberPaymentMethod"][value="wechat"]').checked = true;
        document.querySelectorAll('input[name="memberRegisterCombinationPayment"]').forEach(checkbox => {
            checkbox.checked = false;
        });
        document.getElementById('memberRegisterWechatAmount').value = '';
        document.getElementById('memberRegisterAlipayAmount').value = '';
        document.getElementById('memberRegisterCashAmount').value = '';
        document.getElementById('memberRegisterCombinationPaymentRow').style.display = 'none';
        document.getElementById('memberRegisterPaymentAmountsRow').style.display = 'none';
    } catch (e) {
        console.error('重置支付方式失败:', e);
    }

    // 刷新会员列表
    try {
        loadMembersList();
    } catch (e) {
        console.error('刷新会员列表失败:', e);
    }
    
    // 显示登记成功弹窗
    showRegisterSuccessModal(name, phone, count, memberAmount);
}

// 显示会员登记成功弹窗
function showRegisterSuccessModal(name, phone, count, amount) {
    document.getElementById('successName').textContent = name;
    document.getElementById('successPhone').textContent = phone;
    document.getElementById('successCount').textContent = count + ' 次';
    document.getElementById('successAmount').textContent = amount.toFixed(2) + ' 元';
    document.getElementById('registerSuccessModal').style.display = 'flex';
}

// 关闭会员登记成功弹窗
function closeRegisterSuccessModal() {
    document.getElementById('registerSuccessModal').style.display = 'none';
}

// 显示赠送商品弹窗（保留但不再使用）
function showGiftProductModal() {
    // 清空表单
    document.getElementById('giftProductCode').value = '';
    document.getElementById('giftProductName').value = '';
    document.getElementById('giftProductCategory').value = '';
    document.getElementById('giftProductSize').value = '';
    document.getElementById('giftProductPrice').value = '';
    document.getElementById('giftProductQuantity').value = '1';
    document.getElementById('giftProductSearch').value = '';
    document.getElementById('noGift').checked = false;
    
    // 启用所有字段
    toggleGiftFields();

    // 显示弹窗
    document.getElementById('giftProductModal').classList.add('show');

    // 初始显示商品列表
    renderGiftProducts();
}

// 切换商品字段状态
function toggleGiftFields() {
    const noGift = document.getElementById('noGift').checked;
    document.getElementById('giftProductCode').disabled = noGift;
    document.getElementById('giftProductName').disabled = noGift;
    document.getElementById('giftProductCategory').disabled = noGift;
    document.getElementById('giftProductSize').disabled = noGift;
    document.getElementById('giftProductPrice').disabled = noGift;
    document.getElementById('giftProductQuantity').disabled = noGift;
    document.getElementById('giftProductSearch').disabled = noGift;
}

// 渲染赠送商品列表
function renderGiftProducts() {
    const products = loadProducts();
    const tbody = document.getElementById('giftProductTable');

    if (!products || products.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;color:#888;">暂无商品信息</td></tr>';
        return;
    }

    const keyword = document.getElementById('giftProductSearch').value.trim().toLowerCase();
    let filteredProducts = products;

    // 根据关键词搜索
    if (keyword) {
        filteredProducts = filteredProducts.filter(product =>
            product.code.toLowerCase().includes(keyword) ||
            product.name.toLowerCase().includes(keyword)
        );
    }

    if (filteredProducts.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;color:#888;">未找到匹配商品</td></tr>';
        return;
    }

    tbody.innerHTML = filteredProducts.map(product => `
        <tr>
            <td><button type="button" class="btn-select" onclick="selectGiftProduct(${product.id}); return false;">选择</button></td>
            <td>${product.code}</td>
            <td>${product.name}</td>
            <td>${product.category || '-'}</td>
            <td>${product.size || '-'}</td>
            <td>${product.price.toFixed(2)} 元</td>
        </tr>
    `).join('');
}

// 搜索赠送商品
function searchGiftProducts() {
    renderGiftProducts();
}

// 选择赠送商品
function selectGiftProduct(productId) {
    console.log('选择商品，ID:', productId);

    const products = loadProducts();
    console.log('商品列表:', products);

    const product = products.find(p => p.id === productId);
    console.log('找到商品:', product);

    if (product) {
        document.getElementById('giftProductId').value = product.id;
        document.getElementById('giftProductCode').value = product.code;
        document.getElementById('giftProductName').value = product.name;
        document.getElementById('giftProductCategory').value = product.category || '';
        document.getElementById('giftProductSize').value = product.size || '';
        document.getElementById('giftProductPrice').value = product.price.toFixed(2);

        console.log('商品信息已填充，ID:', product.id);
    } else {
        alert('未找到商品信息');
    }
}

// 关闭赠送商品弹窗
function closeGiftProductModal() {
    document.getElementById('giftProductModal').classList.remove('show');
    tempMemberInfo = null; // 清除临时信息
}

// 确认赠送商品并完成会员登记
function confirmGiftProduct() {
    const noGift = document.getElementById('noGift').checked;
    const productId = document.getElementById('giftProductId').value;
    const productCode = document.getElementById('giftProductCode').value.trim();
    const productName = document.getElementById('giftProductName').value.trim();
    const productCategory = document.getElementById('giftProductCategory').value;
    const productSize = document.getElementById('giftProductSize').value.trim();
    const productPrice = parseFloat(document.getElementById('giftProductPrice').value) || 0;
    const productQuantity = parseInt(document.getElementById('giftProductQuantity').value) || 1;

    // 只有在需要赠送商品时才验证
    if (!noGift) {
        if (!productCode) {
            alert('请输入商品编号');
            return;
        }
        if (!productName) {
            alert('请输入商品名称');
            return;
        }
        if (!productCategory) {
            alert('请选择商品分类');
            return;
        }
    }

    // 获取临时会员信息
    if (!tempMemberInfo) {
        alert('会员信息丢失，请重新登记');
        closeGiftProductModal();
        return;
    }

    const { name, phone, birthday, paymentDetails, memberAmount, memberCount } = tempMemberInfo;

    // 使用手动输入的次数，如果没有则自动计算（金额 * 转换比率）
    const count = memberCount || Math.floor(memberAmount * RATE);
    
    // 判断是登记新会员还是会员充值
    if (tempMemberInfo.birthday !== undefined) {
        // 登记新会员
        const members = loadMembers();
        
        // 构建会员历史记录
        const historyRecord = {
            date: new Date().toLocaleString(),
            amount: count,
            balance: count,
            type: 'registration',
            gift: !noGift,
            originalAmount: memberAmount
        };
        
        // 如果有赠送商品，添加商品信息
        if (!noGift) {
            historyRecord.productCode = productCode;
            historyRecord.productName = productName;
            historyRecord.productCategory = productCategory;
            historyRecord.productSize = productSize;
            historyRecord.productPrice = productPrice;
        }
        
        const newMember = {
            id: Date.now(),
            name: name,
            phone: phone,
            birthday: birthday,
            amount: count,
            status: 'active',
            history: [historyRecord]
        };

        members.push(newMember);
        saveMembers(members);

        // 记录会员支付到当日销售
        recordMemberPaymentToDaily(name, phone, memberAmount, paymentDetails);

        // 记录会员登记到月度统计
        recordMemberRegistrationToMonthlyStats(newMember.id, name, phone, memberAmount);

        // 只有在需要赠送商品时才记录
        if (!noGift) {
            // 记录赠送商品到当日销售（作为赠品，金额为0）
            recordGiftProductToDaily(productId, productCode, productName, productCategory, productSize, productPrice, productQuantity, name, phone);
        }

        // 清空会员登记表单
        document.getElementById('name').value = '';
        document.getElementById('phone').value = '';
        document.getElementById('birthday').value = '';

        // 重置支付方式
        document.querySelector('input[name="memberPaymentMethod"][value="wechat"]').checked = true;
        document.querySelectorAll('input[name="memberRegisterCombinationPayment"]').forEach(checkbox => {
            checkbox.checked = false;
        });
        document.getElementById('memberRegisterWechatAmount').value = '';
        document.getElementById('memberRegisterAlipayAmount').value = '';
        document.getElementById('memberRegisterCashAmount').value = '';
        document.getElementById('memberRegisterCombinationPaymentRow').style.display = 'none';
        document.getElementById('memberRegisterPaymentAmountsRow').style.display = 'none';
        document.getElementById('memberAmount').value = '300';

        renderMembers();

        // 显示支付方式信息
        let paymentInfo = '';
        if (paymentDetails.length > 1) {
            paymentInfo = paymentDetails.map(p => `${getPaymentMethodText(p.method)}: ${p.amount.toFixed(2)}元`).join(' + ');
        } else {
            paymentInfo = getPaymentMethodText(paymentDetails[0].method);
        }

        // 根据是否赠送商品显示不同的提示
        let alertMessage = `会员登记成功！\n会员姓名：${name}\n联系电话：${phone}\n充值金额：${memberAmount.toFixed(2)}元\n获得次数：${count}次\n支付方式：${paymentInfo}`;
        if (!noGift) {
            alertMessage += `\n\n赠送商品：${productName} (${productCode})`;
        }
        alert(alertMessage);
    } else {
        // 会员充值
        // 只有在需要赠送商品时才记录
        if (!noGift) {
            // 记录赠送商品到当日销售（作为赠品，金额为0）
            recordGiftProductToDaily(productId, productCode, productName, productCategory, productSize, productPrice, productQuantity, name, phone);
        }

        // 根据是否赠送商品显示不同的提示
        let alertMessage = `充值成功！\n会员姓名：${name}\n联系电话：${phone}\n充值金额：${memberAmount.toFixed(2)}元\n获得次数：${count}次`;
        if (!noGift) {
            alertMessage += `\n\n赠送商品：${productName} (${productCode})`;
        }
        alert(alertMessage);
    }

    // 关闭弹窗
    closeGiftProductModal();
    tempMemberInfo = null;

    // 清空赠送商品表单
    document.getElementById('giftProductId').value = '';
    document.getElementById('giftProductCode').value = '';
    document.getElementById('giftProductName').value = '';
    document.getElementById('giftProductCategory').value = '';
    document.getElementById('giftProductSize').value = '';
    document.getElementById('giftProductPrice').value = '';
    document.getElementById('giftProductQuantity').value = '1';
    document.getElementById('giftProductSearch').value = '';
    document.getElementById('giftProductTable').innerHTML = '<tr><td colspan="6" style="text-align: center; color: #888;">请搜索商品</td></tr>';
}

// 记录赠送商品到当日销售
function recordGiftProductToDaily(productId, productCode, productName, productCategory, productSize, productPrice, quantity, memberName, memberPhone) {
    const sales = loadDailySales();
    const today = new Date().toLocaleDateString();
    const now = new Date();

    const saleRecord = {
        id: Date.now(),
        date: today,
        timestamp: now.toISOString(),
        time: now.toLocaleTimeString(),
        productCode: productCode,
        productName: productName,
        productCategory: productCategory,
        productSize: productSize,
        productPrice: productPrice,
        quantity: quantity,
        saleType: 'gift',
        memberName: memberName,
        memberPhone: memberPhone,
        paymentMethod: 'gift',
        paymentDetails: [{ method: 'gift', amount: 0 }]
    };

    sales.push(saleRecord);
    saveDailySales(sales);

    // 从商品管理中扣除库存（使用商品ID精准扣除）
    decreaseProductStock(productId, productCode, quantity);
}

// 减少商品库存（根据商品ID精准扣除）
function decreaseProductStock(productId, productCode, quantity) {
    const products = loadProducts();
    let productIndex = -1;

    // 优先根据商品ID查找
    if (productId) {
        productIndex = products.findIndex(p => p.id == productId);
    }

    // 如果ID未找到，则根据商品编号查找（兼容旧数据）
    if (productIndex === -1 && productCode) {
        productIndex = products.findIndex(p => p.code === productCode);
    }

    if (productIndex === -1) {
        console.warn('未找到商品：', productId || productCode);
        return;
    }

    const product = products[productIndex];

    // 如果商品没有数量字段，初始化为1
    if (!product.quantity) {
        product.quantity = 1;
    }

    // 减少库存
    product.quantity -= quantity;

    // 如果库存为0或负数，从商品列表中移除
    if (product.quantity <= 0) {
        products.splice(productIndex, 1);
        console.log('商品已售罄，从商品列表中移除：', product.code, 'ID:', product.id);
    } else {
        console.log('商品库存已更新：', product.code, 'ID:', product.id, '剩余库存：', product.quantity);
    }

    saveProducts(products);
    renderProducts();
}

function useAmount(id) {
    const members = loadMembers();
    const member = members.find(m => m.id === id);

    if (!member) return;

    if (!member.history) {
        member.history = [];
    }

    if (member.status === 'inactive') {
        alert('该会员已失效，无法使用');
        return;
    }

    if (member.amount < USE_COUNT) {
        member.amount = 0;
        member.status = 'inactive';
        member.history.unshift({
            date: new Date().toLocaleString(),
            amount: USE_COUNT,
            balance: 0,
            type: 'inactive'
        });
        saveMembers(members);
        renderMembers();
        alert('次数不足，会员已失效！');
        return;
    }

    // 直接扣除次数，不再选择商品
    member.amount -= USE_COUNT;
    
    member.history.unshift({
        date: new Date().toLocaleString(),
        amount: USE_COUNT,
        balance: member.amount,
        type: 'use'
    });

    saveMembers(members);
    renderMembers();
    
    // 记录会员使用到月度统计
    recordMemberUsageToMonthlyStats(member.id, member.name, member.phone);
    
    alert('使用成功，扣除1次，剩余 ' + member.amount + ' 次');
}

function searchProductInModal() {
    const keyword = document.getElementById('productSearch').value.trim().toLowerCase();
    const resultsContainer = document.getElementById('productSearchResults');

    if (!keyword) {
        resultsContainer.innerHTML = '';
        return;
    }

    const products = loadProducts();
    const filteredProducts = products.filter(product =>
        product.code.toLowerCase().includes(keyword) ||
        product.name.toLowerCase().includes(keyword)
    );

    if (filteredProducts.length === 0) {
        resultsContainer.innerHTML = '<div class="search-result-item" style="color: #999;">未找到匹配的商品</div>';
        return;
    }

    resultsContainer.innerHTML = filteredProducts.map(product => `
        <div class="search-result-item" onclick="selectProductFromSearch(${product.id})">
            <div class="search-result-main">
                <span class="product-code">${product.code}</span>
                <span class="product-name">${product.name}</span>
            </div>
            <div class="search-result-details">
                <span class="product-category">${product.category}</span>
                <span class="product-size">尺码: ${product.size || '-'}</span>
                <span class="product-price">${product.price.toFixed(2)}元</span>
            </div>
        </div>
    `).join('');
}

function selectProductFromSearch(productId) {
    const products = loadProducts();
    const product = products.find(p => p.id == productId);

    if (product) {
        document.getElementById('productCode').value = product.code;
        document.getElementById('productName').value = product.name;
        document.getElementById('productCategory').value = product.category || '';
        document.getElementById('productSize').value = product.size || '';
        document.getElementById('productPrice').value = product.price;
        document.getElementById('selectedProductId').value = product.id;
        document.getElementById('productSearchResults').innerHTML = '';
        document.getElementById('productSearch').value = product.name;
    }
}

function confirmProduct() {
    const productCode = document.getElementById('productCode').value.trim();
    const productName = document.getElementById('productName').value.trim();
    const productSize = document.getElementById('productSize').value.trim();
    const productPrice = document.getElementById('productPrice').value.trim();
    const selectedProductId = document.getElementById('selectedProductId').value;

    if (!productCode) {
        alert('请输入商品编号');
        return;
    }
    if (!productName) {
        alert('请输入商品名称');
        return;
    }
    if (!productPrice) {
        alert('请输入商品价格');
        return;
    }

    const members = loadMembers();
    const member = members.find(m => m.id === usingMemberId);

    if (!member) return;

    member.amount -= USE_COUNT;

    const price = parseFloat(productPrice);

    member.history.unshift({
        date: new Date().toLocaleString(),
        amount: USE_COUNT,
        balance: member.amount,
        type: 'use',
        productCode: productCode,
        productName: productName,
        productSize: productSize,
        productPrice: price
    });

    // 如果是从商品列表选择的，则从库存中扣除数量
    let productCategory = '';
    if (selectedProductId) {
        const products = loadProducts();
        const productIndex = products.findIndex(p => p.id == selectedProductId);
        if (productIndex !== -1) {
            productCategory = products[productIndex].category || '';
            const product = products[productIndex];
            if (product.quantity && product.quantity > 1) {
                // 如果数量大于1，减少数量
                product.quantity -= 1;
            } else {
                // 如果数量为1或没有数量，删除商品
                products.splice(productIndex, 1);
            }
            saveProducts(products);
            renderProducts();
        }
    }

    // 记录到月度统计
    recordProductSaleToMonthlyStats(productCode, productName, productCategory, productSize, price);
    recordMemberUsageToMonthlyStats(member.id, member.name, member.phone, USE_COUNT, price);

    // 记录到当日销售
    recordProductSaleToDaily(productCode, productName, productCategory, productSize, price, 'member');

    if (member.amount <= 0) {
        member.amount = 0;
        member.status = 'inactive';
        alert('次数已用完，会员已失效！');
    } else {
        alert('使用成功，扣除1次，剩余 ' + member.amount + ' 次');
    }

    saveMembers(members);
    renderMembers(members);
    closeProductModal();
}

function closeProductModal() {
    document.getElementById('productModal').classList.remove('show');
    usingMemberId = null;
}

function deleteMember(id) {
    if (!confirm('确定要删除该会员吗？')) return;

    let members = loadMembers();
    members = members.filter(m => m.id !== id);
    saveMembers(members);
    renderMembers();
}

function renderMembers(members) {
    if (!members) {
        members = loadMembers();
    }

    const tbody = document.getElementById('memberTable');

    if (!members || members.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;color:#888;">暂无会员信息</td></tr>';
        document.getElementById('memberCount').textContent = '(0人)';
        document.getElementById('memberPagination')?.remove();
        return;
    }

    const today = new Date();

    members = members.map(member => {
        let isBirthday = false;
        let displayBirthday = '';
        if (member.birthday) {
            const bParts = member.birthday.split('-');
            if (bParts.length === 3) {
                const bYear = parseInt(bParts[0]);
                const bMonth = parseInt(bParts[1]);
                const bDate = parseInt(bParts[2]);
                displayBirthday = `${bYear}年${bMonth}月${bDate}日`;

                // 使用公历生日判断
                const today = new Date();
                const todayMonth = today.getMonth() + 1;
                const todayDate = today.getDate();
                isBirthday = (bMonth === todayMonth && bDate === todayDate);
            }
        }
        return { ...member, isBirthday, displayBirthday };
    });

    members.sort((a, b) => {
        if (a.isBirthday && !b.isBirthday) return -1;
        if (!a.isBirthday && b.isBirthday) return 1;
        return 0;
    });

    const keyword = document.getElementById('searchInput').value.trim().toLowerCase();
    let displayCount = members.length;
    if (keyword) {
        members = members.filter(member =>
            member.name.toLowerCase().includes(keyword) ||
            member.phone.toLowerCase().includes(keyword)
        );
        document.getElementById('memberCount').textContent = `(${displayCount}人，显示${members.length}人)`;
    } else {
        document.getElementById('memberCount').textContent = `(${members.length}人)`;
    }

    // 分页处理
    const totalPages = Math.ceil(members.length / pageSize);
    const totalCount = members.length;
    const startIndex = (currentMemberPage - 1) * pageSize;
    const endIndex = startIndex + pageSize;
    const paginatedMembers = members.slice(startIndex, endIndex);

    tbody.innerHTML = paginatedMembers.map(member => `
        <tr class="${member.isBirthday ? 'birthday-row' : ''}">
            <td>${member.name} ${member.isBirthday ? '🎂' : ''}</td>
            <td>${member.phone}</td>
            <td>${member.displayBirthday || '-'}</td>
            <td class="amount-display">${member.amount} 次</td>
            <td>
                <span class="${member.status === 'active' && member.amount > 0 ? 'status-active' : 'status-inactive'}">
                    ${member.status === 'active' && member.amount > 0 ? '有效' : '已失效'}
                </span>
            </td>
            <td>
                <button class="btn btn-success use-btn" onclick="useAmount(${member.id})" ${member.status === 'inactive' || member.amount <= 0 ? 'disabled' : ''}>
                    使用
                </button>
                <button class="btn btn-warning use-btn" onclick="editMember(${member.id})">
                    修改
                </button>
                <button class="btn btn-primary use-btn" onclick="rechargeMember(${member.id})">
                    充值
                </button>
                <button class="btn btn-danger delete-btn" onclick="deleteMember(${member.id})">
                    删除
                </button>
                <button class="btn btn-info use-btn" onclick="showHistory(${member.id})">
                    历史
                </button>
            </td>
        </tr>
    `).join('');

    // 添加分页控件
    addMemberPagination(totalPages, totalCount);
}

function addMemberPagination(totalPages, totalCount) {
    const oldPagination = document.getElementById('memberPagination');
    if (oldPagination) {
        oldPagination.remove();
    }

    if (totalPages <= 1) return;

    const pagination = document.createElement('div');
    pagination.id = 'memberPagination';
    pagination.className = 'pagination';

    let paginationHTML = `<span class="pagination-info">共 ${totalCount} 条，第 ${currentMemberPage}/${totalPages} 页</span>`;

    paginationHTML += `<button class="btn btn-sm" onclick="changeMemberPage(${currentMemberPage - 1})" ${currentMemberPage === 1 ? 'disabled' : ''}>&laquo; 上一页</button>`;

    const maxVisiblePages = 5;
    let startPage = Math.max(1, currentMemberPage - Math.floor(maxVisiblePages / 2));
    let endPage = Math.min(totalPages, startPage + maxVisiblePages - 1);

    if (endPage - startPage < maxVisiblePages - 1) {
        startPage = Math.max(1, endPage - maxVisiblePages + 1);
    }

    if (startPage > 1) {
        paginationHTML += `<button class="btn btn-sm" onclick="changeMemberPage(1)">1</button>`;
        if (startPage > 2) {
            paginationHTML += `<span class="pagination-ellipsis">...</span>`;
        }
    }

    for (let i = startPage; i <= endPage; i++) {
        paginationHTML += `<button class="btn btn-sm ${i === currentMemberPage ? 'active' : ''}" onclick="changeMemberPage(${i})">${i}</button>`;
    }

    if (endPage < totalPages) {
        if (endPage < totalPages - 1) {
            paginationHTML += `<span class="pagination-ellipsis">...</span>`;
        }
        paginationHTML += `<button class="btn btn-sm" onclick="changeMemberPage(${totalPages})">${totalPages}</button>`;
    }

    paginationHTML += `<button class="btn btn-sm" onclick="changeMemberPage(${currentMemberPage + 1})" ${currentMemberPage === totalPages ? 'disabled' : ''}>下一页 &raquo;</button>`;

    pagination.innerHTML = paginationHTML;

    const table = document.querySelector('#membersTab .member-list');
    if (table) {
        table.parentNode.insertBefore(pagination, table.nextSibling);
    }
}

function changeMemberPage(page) {
    currentMemberPage = page;
    renderMembers();
}

function searchMembers() {
    currentMemberPage = 1;
    renderMembers();
}

function editMember(id) {
    const members = loadMembers();
    const member = members.find(m => m.id === id);

    if (!member) return;

    editingMemberId = id;
    document.getElementById('editName').value = member.name;
    document.getElementById('editPhone').value = member.phone;
    document.getElementById('editBirthday').value = member.birthday || '';
    document.getElementById('editModal').classList.add('show');
}

function confirmEdit() {
    const name = document.getElementById('editName').value.trim();
    const phone = document.getElementById('editPhone').value.trim();
    const birthday = document.getElementById('editBirthday').value;

    if (!name) {
        alert('请输入会员姓名');
        return;
    }
    if (!phone) {
        alert('请输入联系电话');
        return;
    }

    const members = loadMembers();
    const member = members.find(m => m.id === editingMemberId);

    if (member) {
        member.name = name;
        member.phone = phone;
        member.birthday = birthday || '';
        saveMembers(members);
        renderMembers();
    }

    closeModal();
    alert('会员信息修改成功！');
}

function closeModal() {
    document.getElementById('editModal').classList.remove('show');
    editingMemberId = null;
}

function showHistory(id) {
    const members = loadMembers();
    const member = members.find(m => m.id === id);

    if (!member) return;

    const historyList = document.getElementById('historyList');

    if (!member.history || member.history.length === 0) {
        historyList.innerHTML = '<div class="no-history">暂无消费记录</div>';
    } else {
        historyList.innerHTML = member.history.map((item, index) => `
            <div class="history-item ${item.refunded ? 'refunded' : ''}">
                <div>
                    <div class="history-date">${item.date}</div>
                    <div class="history-amount">
                        ${item.type === 'registration' ? '登记 +' : item.type === 'recharge' ? '充值 +' : '消费 -'}${item.amount} 次
                        ${item.gift ? '<span class="gift-tag">【赠品】</span>' : ''}
                        ${item.originalAmount ? `(${item.originalAmount}元)` : ''}
                    </div>
                    ${item.productCode && item.productName ? `
                        <div class="history-product">
                            <div>商品编号: ${item.productCode}</div>
                            <div>商品名称: ${item.productName}</div>
                            ${item.productCategory ? `<div>商品分类: ${item.productCategory}</div>` : ''}
                            ${item.productSize ? `<div>尺码号: ${item.productSize}</div>` : ''}
                            <div>商品价格: ${item.productPrice} 元</div>
                        </div>
                    ` : ''}
                    ${item.refunded ? '<div class="refund-tag">已退款</div>' : ''}
                </div>
                <div class="history-balance">剩余次数: ${item.balance} 次</div>
                ${item.gift && !item.refunded ? `
                    <button class="btn btn-warning" onclick="editGiftInHistory(${member.id}, ${index})">修改赠品</button>
                ` : ''}
                ${item.productCode && item.productName && item.type !== 'registration' && !item.refunded ? `
                    <button class="btn btn-refund" onclick="processRefund(${member.id}, ${index})">退款</button>
                ` : ''}
            </div>
        `).join('');
    }

    document.getElementById('historyModal').classList.add('show');
}

function closeHistoryModal() {
    document.getElementById('historyModal').classList.remove('show');
}

// 修改历史记录中的赠品信息
function editGiftInHistory(memberId, historyIndex) {
    const members = loadMembers();
    const member = members.find(m => m.id === memberId);
    
    if (!member) {
        alert('未找到该会员');
        return;
    }
    
    const historyItem = member.history[historyIndex];
    
    if (!historyItem) {
        alert('未找到该记录');
        return;
    }
    
    // 清空搜索框和搜索结果
    document.getElementById('editGiftSearch').value = '';
    document.getElementById('editGiftSearchResults').innerHTML = '';
    document.getElementById('editGiftSelectedProductId').value = '';
    
    // 填充弹窗中的当前数据
    document.getElementById('editGiftMemberId').value = memberId;
    document.getElementById('editGiftHistoryIndex').value = historyIndex;
    document.getElementById('editGiftCode').value = historyItem.productCode || '';
    document.getElementById('editGiftName').value = historyItem.productName || '';
    document.getElementById('editGiftCategory').value = historyItem.productCategory || '';
    document.getElementById('editGiftSize').value = historyItem.productSize || '';
    document.getElementById('editGiftPrice').value = historyItem.productPrice || 0;
    
    // 显示弹窗
    document.getElementById('editGiftModal').classList.add('show');
}

// 搜索商品用于修改赠品
function searchProductForEditGift() {
    const keyword = document.getElementById('editGiftSearch').value.trim().toLowerCase();
    const resultsContainer = document.getElementById('editGiftSearchResults');

    if (!keyword) {
        resultsContainer.innerHTML = '';
        return;
    }

    const products = loadProducts();
    const filteredProducts = products.filter(product =>
        product.code.toLowerCase().includes(keyword) ||
        product.name.toLowerCase().includes(keyword)
    );

    if (filteredProducts.length === 0) {
        resultsContainer.innerHTML = '<div class="search-result-item" style="color: #999;">未找到匹配的商品</div>';
        return;
    }

    resultsContainer.innerHTML = filteredProducts.map(product => `
        <div class="search-result-item" onclick="selectProductForEditGift(${product.id})">
            <div class="search-result-main">
                <span class="product-code">${product.code}</span>
                <span class="product-name">${product.name}</span>
            </div>
            <div class="search-result-details">
                <span class="product-category">${product.category || '未分类'}</span>
                <span class="product-size">尺码: ${product.size || '-'}</span>
                <span class="product-price">${product.price.toFixed(2)}元</span>
            </div>
        </div>
    `).join('');
}

// 选择商品用于修改赠品
function selectProductForEditGift(productId) {
    const products = loadProducts();
    const product = products.find(p => p.id == productId);

    if (product) {
        document.getElementById('editGiftSelectedProductId').value = productId;
        document.getElementById('editGiftCode').value = product.code;
        document.getElementById('editGiftName').value = product.name;
        document.getElementById('editGiftCategory').value = product.category || '';
        document.getElementById('editGiftSize').value = product.size || '';
        document.getElementById('editGiftPrice').value = product.price;
        document.getElementById('editGiftSearchResults').innerHTML = '';
        document.getElementById('editGiftSearch').value = product.name;
    }
}

// 关闭修改赠品弹窗
function closeEditGiftModal() {
    document.getElementById('editGiftModal').classList.remove('show');
    document.getElementById('editGiftSearch').value = '';
    document.getElementById('editGiftSearchResults').innerHTML = '';
    document.getElementById('editGiftSelectedProductId').value = '';
}

// 确认修改赠品
function confirmEditGift() {
    const memberId = parseInt(document.getElementById('editGiftMemberId').value);
    const historyIndex = parseInt(document.getElementById('editGiftHistoryIndex').value);
    const newCode = document.getElementById('editGiftCode').value.trim();
    const newName = document.getElementById('editGiftName').value.trim();
    const newCategory = document.getElementById('editGiftCategory').value;
    const newSize = document.getElementById('editGiftSize').value.trim();
    const newPrice = parseFloat(document.getElementById('editGiftPrice').value) || 0;
    
    if (!newCode) {
        alert('请输入商品编号');
        return;
    }
    if (!newName) {
        alert('请输入商品名称');
        return;
    }
    if (!newCategory) {
        alert('请选择商品分类');
        return;
    }
    
    const members = loadMembers();
    const memberIndex = members.findIndex(m => m.id === memberId);
    
    if (memberIndex === -1) {
        alert('未找到该会员');
        return;
    }
    
    const member = members[memberIndex];
    const historyItem = member.history[historyIndex];
    
    // 保存原来的赠品信息
    const oldProduct = {
        code: historyItem.productCode,
        name: historyItem.productName,
        category: historyItem.productCategory,
        size: historyItem.productSize,
        price: historyItem.productPrice
    };
    
    // 更新历史记录中的赠品信息为新信息
    historyItem.productCode = newCode;
    historyItem.productName = newName;
    historyItem.productCategory = newCategory;
    historyItem.productSize = newSize;
    historyItem.productPrice = newPrice;
    
    saveMembers(members);
    
    // 更新当日销售记录中对应的赠品信息
    const dailySales = loadDailySales();
    const updatedDailySales = dailySales.map(sale => {
        if (sale.saleType === 'gift' && 
            sale.memberName === member.name && 
            sale.memberPhone === member.phone &&
            sale.productCode === oldProduct.code &&
            sale.productName === oldProduct.name) {
            return {
                ...sale,
                productCode: newCode,
                productName: newName,
                productCategory: newCategory,
                productSize: newSize,
                productPrice: newPrice
            };
        }
        return sale;
    });
    saveDailySales(updatedDailySales);
    
    // 检查是否是从库存搜索选择的商品，如果是则从库存中减少1件
    const selectedProductId = document.getElementById('editGiftSelectedProductId').value;
    if (selectedProductId) {
        let products = loadProducts();
        const productIndex = products.findIndex(p => p.id == selectedProductId);
        if (productIndex !== -1) {
            const product = products[productIndex];
            if (!product.quantity) {
                product.quantity = 1;
            }
            product.quantity -= 1;
            if (product.quantity <= 0) {
                products.splice(productIndex, 1);
            }
            saveProducts(products);
            renderProducts();
        }
    }
    
    // 将原来的赠品信息添加到商品管理中（库存为1件）
    const products = loadProducts();
    const existingProduct = products.find(p =>
        p.code === oldProduct.code &&
        p.name === oldProduct.name &&
        p.category === oldProduct.category &&
        p.size === oldProduct.size &&
        p.price === oldProduct.price
    );
    
    if (existingProduct) {
        existingProduct.quantity += 1;
    } else {
        const newProduct = {
            id: Date.now(),
            code: oldProduct.code,
            name: oldProduct.name,
            category: oldProduct.category,
            size: oldProduct.size,
            price: oldProduct.price,
            quantity: 1
        };
        products.push(newProduct);
    }
    saveProducts(products);
    renderProducts();
    
    closeEditGiftModal();
    
    // 刷新历史记录显示
    showHistory(memberId);
    
    if (selectedProductId) {
        alert(`赠品信息已修改，已从库存移除选择的商品，原赠品"${oldProduct.name}"已添加到商品管理中`);
    } else {
        alert(`赠品信息已修改，原赠品"${oldProduct.name}"已添加到商品管理中`);
    }
}

// 处理退款
// 全局变量存储退款信息
let refundInfo = {
    memberId: null,
    historyIndex: null,
    refundAmount: 0,
    productRefundData: null
};

// 设置退款模式（member-会员退款, product-商品退款）
function setRefundMode(mode) {
    const balanceRow = document.getElementById('refundBalanceRow');
    if (balanceRow) {
        balanceRow.style.display = mode === 'member' ? 'flex' : 'none';
    }
}

function processRefund(memberId, historyIndex) {
    const members = loadMembers();
    const member = members.find(m => m.id === memberId);

    if (!member) {
        alert('未找到该会员');
        return;
    }

    const historyItem = member.history[historyIndex];

    if (!historyItem.productCode || !historyItem.productName) {
        alert('该消费记录没有商品信息，无法退款');
        return;
    }

    if (historyItem.refunded) {
        alert('该记录已退款');
        return;
    }

    // 获取商品实际价格作为退款金额
    const refundAmount = historyItem.productPrice || 30;

    // 存储退款信息到全局变量
    refundInfo = {
        memberId: memberId,
        historyIndex: historyIndex,
        refundAmount: refundAmount,
        productRefundData: null
    };

    // 更新退款金额显示
    document.getElementById('refundAmountDisplay').textContent = refundAmount + ' 元';
    document.getElementById('refundSelectedAmount').textContent = '0 元';

    // 清空所有复选框和金额输入框
    document.querySelectorAll('input[name="refundPaymentMethod"]').forEach(cb => {
        cb.checked = false;
    });
    document.getElementById('refundBalanceAmount').value = '';
    document.getElementById('refundWechatAmount').value = '';
    document.getElementById('refundAlipayAmount').value = '';
    document.getElementById('refundCashAmount').value = '';

    // 隐藏所有金额输入框
    document.getElementById('refundBalanceAmountRow').style.display = 'none';
    document.getElementById('refundWechatAmountRow').style.display = 'none';
    document.getElementById('refundAlipayAmountRow').style.display = 'none';
    document.getElementById('refundCashAmountRow').style.display = 'none';

    // 设置为会员退款模式
    setRefundMode('member');

    // 显示退款方式选择弹窗
    document.getElementById('refundMethodModal').classList.add('show');
}

function closeRefundMethodModal() {
    document.getElementById('refundMethodModal').classList.remove('show');
}

function onRefundPaymentMethodChange() {
    const balanceRow = document.getElementById('refundBalanceRow');
    let selectedMethods = Array.from(document.querySelectorAll('input[name="refundPaymentMethod"]:checked')).map(cb => cb.value);

    // 如果余额退款选项隐藏，则不允许选择余额
    if (balanceRow && balanceRow.style.display === 'none') {
        // 取消余额复选框的选中状态
        const balanceCheckbox = document.querySelector('input[name="refundPaymentMethod"][value="balance"]');
        if (balanceCheckbox) {
            balanceCheckbox.checked = false;
        }
        // 从已选方式中移除balance
        selectedMethods = selectedMethods.filter(m => m !== 'balance');
    }

    // 隐藏所有金额输入框
    document.getElementById('refundBalanceAmountRow').style.display = 'none';
    document.getElementById('refundWechatAmountRow').style.display = 'none';
    document.getElementById('refundAlipayAmountRow').style.display = 'none';
    document.getElementById('refundCashAmountRow').style.display = 'none';

    // 显示选中方式的金额输入框
    selectedMethods.forEach(method => {
        switch (method) {
            case 'balance':
                document.getElementById('refundBalanceAmountRow').style.display = 'block';
                break;
            case 'wechat':
                document.getElementById('refundWechatAmountRow').style.display = 'block';
                break;
            case 'alipay':
                document.getElementById('refundAlipayAmountRow').style.display = 'block';
                break;
            case 'cash':
                document.getElementById('refundCashAmountRow').style.display = 'block';
                break;
        }
    });

    // 计算已选退款金额
    let selectedAmount = 0;
    selectedMethods.forEach(method => {
        switch (method) {
            case 'balance':
                selectedAmount += parseFloat(document.getElementById('refundBalanceAmount').value) || 0;
                break;
            case 'wechat':
                selectedAmount += parseFloat(document.getElementById('refundWechatAmount').value) || 0;
                break;
            case 'alipay':
                selectedAmount += parseFloat(document.getElementById('refundAlipayAmount').value) || 0;
                break;
            case 'cash':
                selectedAmount += parseFloat(document.getElementById('refundCashAmount').value) || 0;
                break;
        }
    });
    document.getElementById('refundSelectedAmount').textContent = selectedAmount.toFixed(2) + ' 元';
}

function getMethodAmount(method) {
    switch (method) {
        case 'balance':
            return parseFloat(document.getElementById('refundBalanceAmount').value) || 0;
        case 'wechat':
            return parseFloat(document.getElementById('refundWechatAmount').value) || 0;
        case 'alipay':
            return parseFloat(document.getElementById('refundAlipayAmount').value) || 0;
        case 'cash':
            return parseFloat(document.getElementById('refundCashAmount').value) || 0;
        default:
            return 0;
    }
}

function confirmRefundMethod() {
    const selectedMethods = Array.from(document.querySelectorAll('input[name="refundPaymentMethod"]:checked')).map(cb => cb.value);

    if (selectedMethods.length === 0) {
        alert('请选择至少一种退款方式');
        return;
    }

    // 获取各种退款方式的金额
    const balanceAmount = parseFloat(document.getElementById('refundBalanceAmount').value) || 0;
    const wechatAmount = parseFloat(document.getElementById('refundWechatAmount').value) || 0;
    const alipayAmount = parseFloat(document.getElementById('refundAlipayAmount').value) || 0;
    const cashAmount = parseFloat(document.getElementById('refundCashAmount').value) || 0;

    // 验证是否有金额输入
    if (balanceAmount <= 0 && wechatAmount <= 0 && alipayAmount <= 0 && cashAmount <= 0) {
        alert('请输入至少一种退款方式的金额');
        return;
    }

    // 计算总退款金额
    let totalRefundAmount = 0;
    if (selectedMethods.includes('balance')) totalRefundAmount += balanceAmount;
    if (selectedMethods.includes('wechat')) totalRefundAmount += wechatAmount;
    if (selectedMethods.includes('alipay')) totalRefundAmount += alipayAmount;
    if (selectedMethods.includes('cash')) totalRefundAmount += cashAmount;

    // 验证总金额不能超过最高退款金额
    if (totalRefundAmount > refundInfo.refundAmount) {
        alert(`总退款金额（${totalRefundAmount.toFixed(2)}元）不能超过商品价格（${refundInfo.refundAmount}元）`);
        return;
    }

    // 构建退款方式描述
    let methodDesc = [];
    if (selectedMethods.includes('balance')) methodDesc.push(`余额: ${balanceAmount.toFixed(2)}元`);
    if (selectedMethods.includes('wechat')) methodDesc.push(`微信: ${wechatAmount.toFixed(2)}元`);
    if (selectedMethods.includes('alipay')) methodDesc.push(`支付宝: ${alipayAmount.toFixed(2)}元`);
    if (selectedMethods.includes('cash')) methodDesc.push(`现金: ${cashAmount.toFixed(2)}元`);

    if (!confirm(`确定要退款吗？\n退款方式：${methodDesc.join(' + ')}\n总退款金额：${totalRefundAmount.toFixed(2)}元\n商品将退回商品管理`)) {
        return;
    }

    // 判断是会员退款还是商品退款
    const isProductRefund = refundInfo.productRefundData !== null;

    if (isProductRefund) {
        // ========== 商品退款处理 ==========
        const { productCode, productName, productCategory, productSize, productPrice, quantity } = refundInfo.productRefundData;

        // 构建支付详情
        const paymentDetails = [];
        if (selectedMethods.includes('wechat') && wechatAmount > 0) {
            paymentDetails.push({ method: 'wechat', amount: -wechatAmount });
        }
        if (selectedMethods.includes('alipay') && alipayAmount > 0) {
            paymentDetails.push({ method: 'alipay', amount: -alipayAmount });
        }
        if (selectedMethods.includes('cash') && cashAmount > 0) {
            paymentDetails.push({ method: 'cash', amount: -cashAmount });
        }

        // 计算主要支付方式用于显示
        let mainPaymentMethod = 'cash';
        if (selectedMethods.includes('wechat') && wechatAmount > 0) mainPaymentMethod = 'wechat';
        else if (selectedMethods.includes('alipay') && alipayAmount > 0) mainPaymentMethod = 'alipay';
        else if (selectedMethods.includes('cash') && cashAmount > 0) mainPaymentMethod = 'cash';

        // 记录退款到当日销售
        const sales = loadDailySales();
        const now = new Date();
        const today = now.toLocaleDateString();

        // 计算非余额退款金额
        const nonBalanceRefundAmount = wechatAmount + alipayAmount + cashAmount;

        if (nonBalanceRefundAmount > 0) {
            const refundRecord = {
                id: Date.now(),
                date: today,
                timestamp: now.toISOString(),
                time: now.toLocaleTimeString(),
                productCode: productCode,
                productName: '退款 - ' + productName,
                productCategory: productCategory,
                productSize: productSize,
                productPrice: -nonBalanceRefundAmount,
                originalPrice: productPrice,
                quantity: -quantity,
                saleType: 'refund',
                paymentMethod: mainPaymentMethod,
                paymentDetails: paymentDetails
            };
            sales.push(refundRecord);
            saveDailySales(sales);

            // 更新月度统计
            const yearMonth = getCurrentYearMonth();
            const stats = getOrCreateMonthlyStats(yearMonth);
            stats[yearMonth].totalSales = Math.max(0, stats[yearMonth].totalSales - nonBalanceRefundAmount);
            stats[yearMonth].totalQuantity = Math.max(0, (stats[yearMonth].totalQuantity || 0) - quantity);
            saveMonthlyStatistics(stats);
        }

        // 将商品退回商品管理（支持数量累积）
        const products = loadProducts();
        const existingProduct = products.find(p => 
            p.code === productCode && 
            p.name === productName && 
            p.category === productCategory && 
            p.size === productSize &&
            p.price === productPrice
        );

        if (existingProduct) {
            existingProduct.quantity = (existingProduct.quantity || 1) + quantity;
        } else {
            products.push({
                id: Date.now(),
                code: productCode,
                name: productName,
                category: productCategory,
                size: productSize,
                price: productPrice,
                quantity: quantity
            });
        }
        saveProducts(products);

        // 清空表单
        document.getElementById('refundProductCode').value = '';
        document.getElementById('refundProductName').value = '';
        document.getElementById('refundProductCategory').value = '';
        document.getElementById('refundProductSize').value = '';
        document.getElementById('refundProductPrice').value = '';
        document.getElementById('refundQuantity').value = '1';

        // 构建成功提示信息
        let successMsg = [];
        if (selectedMethods.includes('wechat') && wechatAmount > 0) {
            successMsg.push(`微信退款: ${wechatAmount.toFixed(2)}元`);
        }
        if (selectedMethods.includes('alipay') && alipayAmount > 0) {
            successMsg.push(`支付宝退款: ${alipayAmount.toFixed(2)}元`);
        }
        if (selectedMethods.includes('cash') && cashAmount > 0) {
            successMsg.push(`现金退款: ${cashAmount.toFixed(2)}元`);
        }

        alert(`商品退款成功！\n${successMsg.join('\n')}\n总退款金额：${totalRefundAmount.toFixed(2)}元\n已退回库存：${quantity}件`);

    } else {
        // ========== 会员退款处理 ==========
        const members = loadMembers();
        const memberIndex = members.findIndex(m => m.id === refundInfo.memberId);

        if (memberIndex === -1) {
            alert('未找到该会员');
            return;
        }

        const member = members[memberIndex];
        const historyItem = member.history[refundInfo.historyIndex];

        // 如果有余额退款，增加会员余额
        if (selectedMethods.includes('balance') && balanceAmount > 0) {
            members[memberIndex].amount = (members[memberIndex].amount || 0) + balanceAmount;
        }

        // 标记历史记录为已退款
        member.history[refundInfo.historyIndex].refunded = true;

        // 更新会员余额记录
        member.history[refundInfo.historyIndex].balance = members[memberIndex].amount;

        // 将商品退回商品管理（支持数量累积）
        const products = loadProducts();
        
        // 查找是否已有相同商品
        const existingProduct = products.find(p => 
            p.code === historyItem.productCode && 
            p.name === historyItem.productName && 
            p.category === (historyItem.productCategory || '') && 
            p.size === (historyItem.productSize || '') &&
            p.price === historyItem.productPrice
        );

        if (existingProduct) {
            existingProduct.quantity = (existingProduct.quantity || 1) + 1;
        } else {
            products.push({
                id: Date.now(),
                code: historyItem.productCode,
                name: historyItem.productName,
                size: historyItem.productSize || '',
                price: historyItem.productPrice || 0,
                category: historyItem.productCategory || '',
                quantity: 1
            });
        }
        saveProducts(products);

        // 如果有非余额退款，记录到当日销售
        const sales = loadDailySales();
        const now = new Date();
        
        const nonBalanceRefundAmount = wechatAmount + alipayAmount + cashAmount;
        const hasNonBalanceRefund = nonBalanceRefundAmount > 0;

        if (hasNonBalanceRefund) {
            const paymentDetails = [];
            if (selectedMethods.includes('wechat') && wechatAmount > 0) {
                paymentDetails.push({ method: 'wechat', amount: -wechatAmount });
            }
            if (selectedMethods.includes('alipay') && alipayAmount > 0) {
                paymentDetails.push({ method: 'alipay', amount: -alipayAmount });
            }
            if (selectedMethods.includes('cash') && cashAmount > 0) {
                paymentDetails.push({ method: 'cash', amount: -cashAmount });
            }

            let mainPaymentMethod = 'wechat';
            if (selectedMethods.includes('wechat') && wechatAmount > 0) mainPaymentMethod = 'wechat';
            else if (selectedMethods.includes('alipay') && alipayAmount > 0) mainPaymentMethod = 'alipay';
            else if (selectedMethods.includes('cash') && cashAmount > 0) mainPaymentMethod = 'cash';

            const refundRecord = {
                id: Date.now(),
                date: now.toLocaleDateString(),
                timestamp: now.toISOString(),
                time: now.toLocaleTimeString(),
                productCode: historyItem.productCode,
                productName: '退款 - ' + historyItem.productName,
                productCategory: historyItem.productCategory || '',
                productSize: historyItem.productSize || '',
                productPrice: -nonBalanceRefundAmount,
                originalPrice: nonBalanceRefundAmount,
                quantity: -1,
                saleType: 'refund',
                memberName: member.name,
                memberPhone: member.phone,
                paymentMethod: mainPaymentMethod,
                paymentDetails: paymentDetails
            };
            sales.push(refundRecord);
            saveDailySales(sales);

            const yearMonth = getCurrentYearMonth();
            const stats = getOrCreateMonthlyStats(yearMonth);
            stats[yearMonth].totalSales = Math.max(0, stats[yearMonth].totalSales - nonBalanceRefundAmount);
            stats[yearMonth].totalQuantity = Math.max(0, (stats[yearMonth].totalQuantity || 0) - 1);
            saveMonthlyStatistics(stats);
        }

        // 保存会员数据
        saveMembers(members);

        // 刷新会员列表显示
        renderMembers();

        // 刷新历史记录显示
        showHistory(refundInfo.memberId);

        // 构建成功提示信息
        let successMsg = [];
        if (selectedMethods.includes('balance') && balanceAmount > 0) {
            successMsg.push(`余额退款: ${balanceAmount.toFixed(2)}元`);
        }
        if (selectedMethods.includes('wechat') && wechatAmount > 0) {
            successMsg.push(`微信退款: ${wechatAmount.toFixed(2)}元`);
        }
        if (selectedMethods.includes('alipay') && alipayAmount > 0) {
            successMsg.push(`支付宝退款: ${alipayAmount.toFixed(2)}元`);
        }
        if (selectedMethods.includes('cash') && cashAmount > 0) {
            successMsg.push(`现金退款: ${cashAmount.toFixed(2)}元`);
        }

        alert(`退款成功！\n${successMsg.join('\n')}\n总退款金额：${totalRefundAmount.toFixed(2)}元\n商品已退回库存`);
    }

    // 关闭退款方式选择弹窗
    closeRefundMethodModal();
}

function rechargeMember(id) {
    rechargingMemberId = id;
    // 重置支付方式
    document.querySelector('input[name="rechargePaymentMethod"][value="wechat"]').checked = true;
    document.querySelectorAll('input[name="rechargeCombinationPayment"]').forEach(checkbox => {
        checkbox.checked = false;
    });
    document.getElementById('rechargeWechatAmount').value = '';
    document.getElementById('rechargeAlipayAmount').value = '';
    document.getElementById('rechargeCashAmount').value = '';
    document.getElementById('rechargeCombinationPaymentRow').style.display = 'none';
    document.getElementById('rechargePaymentAmountsRow').style.display = 'none';
    // 隐藏所有金额输入框
    document.getElementById('rechargeWechatAmount').parentElement.style.display = 'none';
    document.getElementById('rechargeAlipayAmount').parentElement.style.display = 'none';
    document.getElementById('rechargeCashAmount').parentElement.style.display = 'none';
    document.getElementById('rechargeModal').classList.add('show');
}

// 充值支付方式变化
function onRechargePaymentMethodChange() {
    const selectedMethod = document.querySelector('input[name="rechargePaymentMethod"]:checked').value;
    const combinationRow = document.getElementById('rechargeCombinationPaymentRow');
    const amountsRow = document.getElementById('rechargePaymentAmountsRow');

    if (selectedMethod === 'combination') {
        combinationRow.style.display = 'block';
        amountsRow.style.display = 'none';
    } else {
        combinationRow.style.display = 'none';
        amountsRow.style.display = 'none';
    }
}

// 充值组合支付方式变化
function onRechargeCombinationPaymentChange() {
    const checkboxes = document.querySelectorAll('input[name="rechargeCombinationPayment"]:checked');
    const amountsRow = document.getElementById('rechargePaymentAmountsRow');

    // 隐藏所有金额输入框
    document.getElementById('rechargeWechatAmount').parentElement.style.display = 'none';
    document.getElementById('rechargeAlipayAmount').parentElement.style.display = 'none';
    document.getElementById('rechargeCashAmount').parentElement.style.display = 'none';

    if (checkboxes.length > 0) {
        amountsRow.style.display = 'block';

        // 只显示勾选的支付方式对应的金额输入框
        checkboxes.forEach(checkbox => {
            const method = checkbox.value;
            if (method === 'wechat') {
                document.getElementById('rechargeWechatAmount').parentElement.style.display = 'block';
            } else if (method === 'alipay') {
                document.getElementById('rechargeAlipayAmount').parentElement.style.display = 'block';
            } else if (method === 'cash') {
                document.getElementById('rechargeCashAmount').parentElement.style.display = 'block';
            }
        });
    } else {
        amountsRow.style.display = 'none';
    }
}

function confirmRecharge() {
    const amount = parseFloat(document.getElementById('rechargeAmount').value);
    const count = parseInt(document.getElementById('rechargeCount').value);

    if (!amount || amount <= 0) {
        alert('请输入有效的充值金额');
        return;
    }
    if (!count || count <= 0) {
        alert('请输入有效的充值次数');
        return;
    }

    // 获取支付方式
    const selectedMethod = document.querySelector('input[name="rechargePaymentMethod"]:checked').value;
    let paymentDetails = [];

    if (selectedMethod === 'combination') {
        const checkboxes = document.querySelectorAll('input[name="rechargeCombinationPayment"]:checked');
        if (checkboxes.length === 0) {
            alert('请至少选择一种支付方式');
            return;
        }

        let totalAmount = 0;
        checkboxes.forEach(checkbox => {
            const method = checkbox.value;
            let amountValue = 0;

            if (method === 'wechat') {
                amountValue = parseFloat(document.getElementById('rechargeWechatAmount').value) || 0;
            } else if (method === 'alipay') {
                amountValue = parseFloat(document.getElementById('rechargeAlipayAmount').value) || 0;
            } else if (method === 'cash') {
                amountValue = parseFloat(document.getElementById('rechargeCashAmount').value) || 0;
            }

            if (amountValue > 0) {
                paymentDetails.push({ method, amount: amountValue });
                totalAmount += amountValue;
            }
        });

        if (paymentDetails.length === 0) {
            alert('请输入支付金额');
            return;
        }

        if (Math.abs(totalAmount - amount) > 0.01) {
            alert(`支付金额总和（${totalAmount.toFixed(2)}元）必须等于充值金额（${amount.toFixed(2)}元）`);
            return;
        }
    } else {
        paymentDetails = [{ method: selectedMethod, amount }];
    }

    const members = loadMembers();
    const member = members.find(m => m.id === rechargingMemberId);

    if (!member) return;

    member.amount += count;

    if (!member.history) {
        member.history = [];
    }

    member.history.unshift({
        date: new Date().toLocaleString(),
        amount: count,
        balance: member.amount,
        type: 'recharge',
        originalAmount: amount
    });

    if (member.status === 'inactive') {
        member.status = 'active';
    }

    saveMembers(members);
    renderMembers();
    closeRechargeModal();

    // 记录充值支付到当日销售
    recordMemberPaymentToDaily(member.name, member.phone, amount, paymentDetails);
    
    // 记录会员充值到月度统计
    recordMemberRechargeToMonthlyStats(member.id, member.name, member.phone, amount);
    
    alert(`充值成功！\n会员姓名：${member.name}\n充值金额：${amount}元\n获得次数：${count}次\n剩余次数：${member.amount}次`);
}

function closeRechargeModal() {
    document.getElementById('rechargeModal').classList.remove('show');
    rechargingMemberId = null;
}

// 商品分类管理相关函数
function loadCategories() {
    const categories = localStorage.getItem('categories');
    if (categories) {
        return JSON.parse(categories);
    }
    // 如果没有分类，初始化默认分类
    const defaultCategories = ['男鞋', '女鞋', '运动鞋'];
    saveCategories(defaultCategories);
    return defaultCategories;
}

function saveCategories(categories) {
    localStorage.setItem('categories', JSON.stringify(categories));
}

function showCategoryModal() {
    document.getElementById('newCategoryName').value = '';
    renderCategoryList();
    document.getElementById('categoryModal').classList.add('show');
}

function closeCategoryModal() {
    document.getElementById('categoryModal').classList.remove('show');
}

function addCategory() {
    const categoryName = document.getElementById('newCategoryName').value.trim();
    if (!categoryName) {
        alert('请输入分类名称');
        return;
    }
    
    const categories = loadCategories();
    if (categories.includes(categoryName)) {
        alert('该分类已存在');
        return;
    }
    
    categories.push(categoryName);
    saveCategories(categories);
    renderCategoryList();
    renderAllCategoryDropdowns();
    renderProductCategoryTabs();
    document.getElementById('newCategoryName').value = '';
    alert('分类添加成功');
}

function deleteCategory(categoryName) {
    if (confirm(`确定要删除分类 "${categoryName}" 吗？`)) {
        const categories = loadCategories();
        const filtered = categories.filter(c => c !== categoryName);
        saveCategories(filtered);
        renderCategoryList();
        renderAllCategoryDropdowns();
        renderProductCategoryTabs();
    }
}

function renderCategoryList() {
    const categories = loadCategories();
    const container = document.getElementById('categoryList');
    
    if (categories.length === 0) {
        container.innerHTML = '<p style="color: #999;">暂无分类</p>';
        return;
    }
    
    container.innerHTML = categories.map(category => `
        <div class="category-item">
            <span>${category}</span>
            <button class="btn btn-danger btn-sm" onclick="deleteCategory('${category}')">删除</button>
        </div>
    `).join('');
}

function renderCategoryDropdown(selectId) {
    const categories = loadCategories();
    const select = document.getElementById(selectId);
    if (!select) return;
    
    // 保存当前选中值
    const selectedValue = select.value;
    
    // 清空除了第一个选项外的所有选项
    while (select.options.length > 1) {
        select.remove(1);
    }
    
    // 添加分类选项
    categories.forEach(category => {
        const option = document.createElement('option');
        option.value = category;
        option.textContent = category;
        select.appendChild(option);
    });
    
    // 恢复选中值
    if (selectedValue && categories.includes(selectedValue)) {
        select.value = selectedValue;
    }
}

function renderAllCategoryDropdowns() {
    const dropdownIds = [
        'salesProductCategory',
        'refundProductCategory',
        'addProductCategory',
        'editProductCategory',
        'productCategory',
        'giftProductCategory',
        'editGiftCategory'
    ];
    
    dropdownIds.forEach(id => {
        renderCategoryDropdown(id);
    });
    
    // 更新导入商品弹窗中的分类选项显示
    const categories = loadCategories();
    const optionsElement = document.getElementById('importCategoryOptions');
    if (optionsElement) {
        optionsElement.textContent = categories.join(', ');
    }
}

function renderProductCategoryTabs() {
    const categories = loadCategories();
    const tabsContainer = document.getElementById('productCategoryTabs');
    
    // 保留"全部"按钮
    const allButton = tabsContainer.querySelector('.category-tab.active');
    tabsContainer.innerHTML = '<button class="category-tab active" onclick="switchProductCategory(\'all\')">全部</button>';
    
    // 添加分类按钮
    categories.forEach(category => {
        const button = document.createElement('button');
        button.className = 'category-tab';
        button.textContent = category;
        button.onclick = () => switchProductCategory(category);
        tabsContainer.appendChild(button);
    });
}

// 商品管理相关函数
function loadProducts() {
    const products = localStorage.getItem('products');
    return products ? JSON.parse(products) : [];
}

function saveProducts(products) {
    localStorage.setItem('products', JSON.stringify(products));
}

function addProduct() {
    document.getElementById('addProductCode').value = '';
    document.getElementById('addProductName').value = '';
    document.getElementById('addProductSize').value = '';
    document.getElementById('addProductPrice').value = '';
    document.getElementById('addProductQuantity').value = '1';
    document.getElementById('addProductModal').classList.add('show');
}

function confirmAddProduct() {
    const code = document.getElementById('addProductCode').value.trim();
    const name = document.getElementById('addProductName').value.trim();
    const size = document.getElementById('addProductSize').value.trim();
    const price = parseFloat(document.getElementById('addProductPrice').value);
    const category = document.getElementById('addProductCategory').value;
    const quantity = parseInt(document.getElementById('addProductQuantity').value) || 1;

    if (!code) {
        alert('请输入商品编号');
        return;
    }
    if (!name) {
        alert('请输入商品名称');
        return;
    }
    if (isNaN(price) || price < 0) {
        alert('请输入有效的商品价格');
        return;
    }
    if (quantity < 1) {
        alert('请输入有效的添加数量');
        return;
    }

    const products = loadProducts();

    // 查找是否已有相同商品（商品编号、商品名称、商品分类、尺码号、商品价格都相同）
    const existingProduct = products.find(p => 
        p.code === code && 
        p.name === name && 
        p.category === category && 
        p.size === size &&
        p.price === price
    );

    if (existingProduct) {
        // 如果存在相同商品，增加数量
        existingProduct.quantity = (existingProduct.quantity || 1) + quantity;
        saveProducts(products);
        renderProducts();
        closeAddProductModal();
        alert(`商品数量增加成功！当前数量: ${existingProduct.quantity}`);
    } else {
        // 如果不存在，创建新商品
        const newProduct = {
            id: Date.now(),
            code: code,
            name: name,
            size: size,
            price: price,
            category: category,
            quantity: quantity
        };
        products.push(newProduct);
        saveProducts(products);
        renderProducts();
        closeAddProductModal();
        alert(`商品添加成功！共添加 ${quantity} 件`);
    }
}

function closeAddProductModal() {
    document.getElementById('addProductModal').classList.remove('show');
}

function editProduct(id) {
    const products = loadProducts();
    const product = products.find(p => p.id === id);

    if (!product) return;

    editingProductId = id;
    document.getElementById('editProductCode').value = product.code;
    document.getElementById('editProductName').value = product.name;
    document.getElementById('editProductSize').value = product.size || '';
    document.getElementById('editProductPrice').value = product.price;
    document.getElementById('editProductCategory').value = product.category || '男鞋';
    document.getElementById('editProductModal').classList.add('show');
}

function confirmEditProduct() {
    const code = document.getElementById('editProductCode').value.trim();
    const name = document.getElementById('editProductName').value.trim();
    const size = document.getElementById('editProductSize').value.trim();
    const price = parseFloat(document.getElementById('editProductPrice').value);
    const category = document.getElementById('editProductCategory').value;

    if (!code) {
        alert('请输入商品编号');
        return;
    }
    if (!name) {
        alert('请输入商品名称');
        return;
    }
    if (isNaN(price) || price < 0) {
        alert('请输入有效的商品价格');
        return;
    }

    const products = loadProducts();
    const product = products.find(p => p.id === editingProductId);

    if (product) {
        // 检查商品编号是否与其他商品重复
        if (products.some(p => p.code === code && p.id !== editingProductId)) {
            alert('商品编号已存在');
            return;
        }

        product.code = code;
        product.name = name;
        product.size = size;
        product.price = price;
        product.category = category;
        saveProducts(products);
        renderProducts();
        closeEditProductModal();
        alert('商品修改成功！');
    }
}

function closeEditProductModal() {
    document.getElementById('editProductModal').classList.remove('show');
    editingProductId = null;
}

function deleteProduct(id) {
    if (!confirm('确定要删除该商品吗？')) return;

    let products = loadProducts();
    products = products.filter(p => p.id !== id);
    saveProducts(products);
    renderProducts();
    alert('商品删除成功！');
}

// 全选/取消全选商品
function toggleAllProducts() {
    const selectAllCheckbox = document.getElementById('selectAllProducts');
    const productCheckboxes = document.querySelectorAll('.product-checkbox');

    productCheckboxes.forEach(checkbox => {
        checkbox.checked = selectAllCheckbox.checked;
    });
}

// 更新全选复选框状态
function updateSelectAllCheckbox() {
    const selectAllCheckbox = document.getElementById('selectAllProducts');
    const productCheckboxes = document.querySelectorAll('.product-checkbox');
    const checkedCheckboxes = document.querySelectorAll('.product-checkbox:checked');

    selectAllCheckbox.checked = productCheckboxes.length > 0 && checkedCheckboxes.length === productCheckboxes.length;
}

// 显示出库弹窗
function showOutboundModal() {
    document.getElementById('outboundDestination').value = '';
    document.getElementById('outboundRemark').value = '';
    document.getElementById('outboundSearchInput').value = '';
    
    // 渲染商品列表
    renderOutboundProductList(loadProducts());
    
    document.getElementById('outboundModal').classList.add('show');
}

// 渲染出库商品列表
function renderOutboundProductList(products) {
    const container = document.getElementById('outboundProductList');
    
    if (products.length === 0) {
        container.innerHTML = '<p style="text-align: center; color: #888; padding: 20px;">暂无商品</p>';
        return;
    }
    
    let html = '<table class="member-list" style="margin: 0;">';
    html += '<thead><tr><th style="width: 40px;">选择</th><th>商品编号</th><th>商品名称</th><th>分类</th><th>尺码</th><th>价格</th><th>库存</th><th style="width: 100px;">出库数量</th></tr></thead><tbody>';
    
    products.forEach(product => {
        html += `
            <tr>
                <td><input type="checkbox" class="outbound-checkbox" value="${product.id}"></td>
                <td>${product.code}</td>
                <td>${product.name}</td>
                <td>${product.category || '-'}</td>
                <td>${product.size || '-'}</td>
                <td>${product.price.toFixed(2)}</td>
                <td>${product.quantity || 1}</td>
                <td><input type="number" class="outbound-quantity" data-product-id="${product.id}" min="1" max="${product.quantity || 1}" value="1" style="width: 80px; padding: 5px;"></td>
            </tr>
        `;
    });
    
    html += '</tbody></table>';
    container.innerHTML = html;
}

// 搜索出库商品
function searchOutboundProducts() {
    const searchText = document.getElementById('outboundSearchInput').value.toLowerCase();
    const products = loadProducts();
    
    const filteredProducts = products.filter(p => 
        (p.code && p.code.toLowerCase().includes(searchText)) ||
        (p.name && p.name.toLowerCase().includes(searchText))
    );
    
    renderOutboundProductList(filteredProducts);
}

// 关闭出库弹窗
function closeOutboundModal() {
    document.getElementById('outboundModal').classList.remove('show');
}

// 确认出库
function confirmOutbound() {
    const selectedCheckboxes = document.querySelectorAll('.outbound-checkbox:checked');
    const destination = document.getElementById('outboundDestination').value;
    const remark = document.getElementById('outboundRemark').value.trim();

    if (selectedCheckboxes.length === 0) {
        alert('请先选择要出库的商品');
        return;
    }

    if (!destination) {
        alert('请选择出库去向');
        return;
    }

    const products = loadProducts();
    const outboundRecords = loadOutboundRecords();
    const outboundDate = new Date().toLocaleString();
    
    let totalOutboundQuantity = 0;
    let outboundDetails = [];

    // 验证出库数量并收集出库信息
    for (const checkbox of selectedCheckboxes) {
        const productId = checkbox.value;
        const quantityInput = document.querySelector(`.outbound-quantity[data-product-id="${productId}"]`);
        const outboundQty = parseInt(quantityInput.value) || 1;
        
        const product = products.find(p => String(p.id) === productId);
        if (!product) continue;
        
        const currentQty = product.quantity !== undefined ? product.quantity : 0;
        
        if (outboundQty > currentQty) {
            alert(`商品 "${product.name}" 的出库数量(${outboundQty})超过库存(${currentQty})`);
            return;
        }
        
        totalOutboundQuantity += outboundQty;
        outboundDetails.push({
            product: product,
            quantity: outboundQty
        });
    }

    if (!confirm(`确定要出库 ${totalOutboundQuantity} 件商品吗？`)) {
        return;
    }

    // 执行出库操作
    outboundDetails.forEach(item => {
        const product = item.product;
        const outboundQty = item.quantity;
        const currentQty = product.quantity || 1;
        
        // 更新库存
        product.quantity = currentQty - outboundQty;
        
        // 记录出库信息
        outboundRecords.push({
            id: Date.now() + Math.random(),
            productId: product.id,
            productCode: product.code,
            productName: product.name,
            productCategory: product.category,
            productSize: product.size,
            productPrice: product.price,
            quantity: outboundQty,
            destination: destination,
            destinationText: getDestinationText(destination),
            remark: remark,
            outboundDate: outboundDate,
            timestamp: new Date().toISOString()
        });
    });

    // 删除库存为0的商品
    const remainingProducts = products.filter(p => p.quantity === undefined || p.quantity > 0);
    saveProducts(remainingProducts);
    saveOutboundRecords(outboundRecords);

    renderProducts();
    closeOutboundModal();

    const destinationText = getDestinationText(destination);
    alert(`出库成功！\n已将 ${totalOutboundQuantity} 件商品${destinationText}`);
}

// 获取出库去向文本
function getDestinationText(destination) {
    const destinations = {
        'factory': '返回厂家',
        'exchange': '店铺调换'
    };
    return destinations[destination] || destination;
}

// 加载出库记录
function loadOutboundRecords() {
    const records = localStorage.getItem('outboundRecords');
    return records ? JSON.parse(records) : [];
}

// 保存出库记录
function saveOutboundRecords(records) {
    localStorage.setItem('outboundRecords', JSON.stringify(records));
}

// 显示出库记录弹窗
function showOutboundRecords() {
    const outboundRecords = loadOutboundRecords();

    if (!outboundRecords || outboundRecords.length === 0) {
        alert('暂无出库记录');
        return;
    }

    currentOutboundRecordsPage = 1;
    renderOutboundRecords(outboundRecords);
    document.getElementById('outboundRecordsModal').classList.add('show');

    // 添加ESC键监听
    document.addEventListener('keydown', handleOutboundRecordsEsc);
}

// 关闭出库记录弹窗
function closeOutboundRecordsModal() {
    document.getElementById('outboundRecordsModal').classList.remove('show');
    // 移除ESC键监听
    document.removeEventListener('keydown', handleOutboundRecordsEsc);
}

// 处理ESC键关闭出库记录弹窗
function handleOutboundRecordsEsc(event) {
    if (event.key === 'Escape' || event.keyCode === 27) {
        closeOutboundRecordsModal();
    }
}

// 渲染出库记录
function renderOutboundRecords(records) {
    const tbody = document.getElementById('outboundRecordsTable');
    const pagination = document.getElementById('outboundRecordsPagination');

    if (!records || records.length === 0) {
        tbody.innerHTML = '<tr><td colspan="9" style="text-align:center;color:#888;">暂无出库记录</td></tr>';
        pagination.innerHTML = '';
        return;
    }

    // 按时间倒序排列
    const sortedRecords = [...records].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

    // 分页计算
    const totalPages = Math.ceil(sortedRecords.length / pageSize);
    const startIndex = (currentOutboundRecordsPage - 1) * pageSize;
    const endIndex = startIndex + pageSize;
    const paginatedRecords = sortedRecords.slice(startIndex, endIndex);

    tbody.innerHTML = paginatedRecords.map(record => `
        <tr>
            <td>${record.outboundDate}</td>
            <td>${record.productCode}</td>
            <td>${record.productName}</td>
            <td>${record.productCategory || '-'}</td>
            <td>${record.productSize || '-'}</td>
            <td>${record.productPrice.toFixed(2)} 元</td>
            <td>${record.quantity || 1} 件</td>
            <td>${record.destinationText}</td>
            <td>${record.remark || '-'}</td>
        </tr>
    `).join('');

    // 添加分页控件
    renderOutboundRecordsPagination(totalPages);
}

// 渲染出库记录分页控件
function renderOutboundRecordsPagination(totalPages) {
    const pagination = document.getElementById('outboundRecordsPagination');

    if (totalPages <= 1) {
        pagination.innerHTML = '';
        return;
    }

    let paginationHTML = '<button class="btn btn-sm" onclick="changeOutboundRecordsPage(' + (currentOutboundRecordsPage - 1) + ')" ' + (currentOutboundRecordsPage === 1 ? 'disabled' : '') + '>&laquo; 上一页</button>';

    for (let i = 1; i <= totalPages; i++) {
        if (i === currentOutboundRecordsPage) {
            paginationHTML += '<button class="btn btn-sm btn-primary" onclick="changeOutboundRecordsPage(' + i + ')">' + i + '</button>';
        } else {
            paginationHTML += '<button class="btn btn-sm" onclick="changeOutboundRecordsPage(' + i + ')">' + i + '</button>';
        }
    }

    paginationHTML += '<button class="btn btn-sm" onclick="changeOutboundRecordsPage(' + (currentOutboundRecordsPage + 1) + ')" ' + (currentOutboundRecordsPage === totalPages ? 'disabled' : '') + '>下一页 &raquo;</button>';

    pagination.innerHTML = paginationHTML;
}

// 切换出库记录页码
function changeOutboundRecordsPage(page) {
    currentOutboundRecordsPage = page;
    refreshOutboundRecordsDisplay();
}

// 刷新出库记录显示
function refreshOutboundRecordsDisplay() {
    const keyword = document.getElementById('outboundSearchInput').value.trim().toLowerCase();
    const startDate = document.getElementById('startDate').value;
    const endDate = document.getElementById('endDate').value;
    const outboundRecords = loadOutboundRecords();

    let filteredRecords = outboundRecords;

    // 按关键词过滤
    if (keyword) {
        filteredRecords = filteredRecords.filter(record =>
            record.productCode.toLowerCase().includes(keyword) ||
            record.productName.toLowerCase().includes(keyword)
        );
    }

    // 按日期范围过滤
    if (startDate || endDate) {
        filteredRecords = filteredRecords.filter(record => {
            const recordDate = new Date(record.timestamp);
            recordDate.setHours(0, 0, 0, 0);

            if (startDate) {
                const start = new Date(startDate);
                start.setHours(0, 0, 0, 0);
                if (recordDate < start) return false;
            }

            if (endDate) {
                const end = new Date(endDate);
                end.setHours(23, 59, 59, 999);
                if (recordDate > end) return false;
            }

            return true;
        });
    }

    renderOutboundRecords(filteredRecords);
}

// 清空日期范围
function clearDateRange() {
    document.getElementById('startDate').value = '';
    document.getElementById('endDate').value = '';
    searchOutboundRecords();
}

// 搜索出库记录
function searchOutboundRecords() {
    currentOutboundRecordsPage = 1;
    refreshOutboundRecordsDisplay();
}

function renderProducts() {
    const products = loadProducts();
    console.log('renderProducts - 加载商品数量:', products.length);
    console.log('renderProducts - 当前分类:', currentProductCategory);
    console.log('renderProducts - 当前页码:', currentProductPage);

    const tbody = document.getElementById('productTable');

    if (!products || products.length === 0) {
        tbody.innerHTML = '<tr><td colspan="8" style="text-align:center;color:#888;">暂无商品信息</td></tr>';
        document.getElementById('productCount').textContent = '(0件)';
        document.getElementById('productPagination')?.remove();
        return;
    }

    const keyword = document.getElementById('productSearchInput').value.trim().toLowerCase();
    console.log('renderProducts - 搜索关键词:', keyword);

    let filteredProducts = products;
    
    // 计算所有商品的数量之和
    let totalQuantitySum = products.reduce((sum, p) => sum + (p.quantity || 0), 0);

    // 根据分类过滤
    if (currentProductCategory !== 'all') {
        filteredProducts = filteredProducts.filter(product => product.category === currentProductCategory);
        console.log('renderProducts - 分类过滤后数量:', filteredProducts.length);
    }

    // 计算分类过滤后的数量之和
    let filteredQuantitySum = filteredProducts.reduce((sum, p) => sum + (p.quantity || 0), 0);

    // 根据关键词搜索
    if (keyword) {
        filteredProducts = filteredProducts.filter(product =>
            product.code.toLowerCase().includes(keyword) ||
            product.name.toLowerCase().includes(keyword)
        );
        console.log('renderProducts - 搜索过滤后数量:', filteredProducts.length);
        // 计算搜索过滤后商品的数量之和
        let searchFilteredQuantitySum = filteredProducts.reduce((sum, p) => sum + (p.quantity || 0), 0);
        document.getElementById('productCount').textContent = `(${totalQuantitySum}件，显示库存${searchFilteredQuantitySum}件)`;
    } else {
        // 无搜索时，显示总库存数量
        document.getElementById('productCount').textContent = `(${filteredQuantitySum}件)`;
    }

    // 分页处理
    const totalPages = Math.ceil(filteredProducts.length / pageSize);
    const totalCount = filteredProducts.length;
    const startIndex = (currentProductPage - 1) * pageSize;
    const endIndex = startIndex + pageSize;
    const paginatedProducts = filteredProducts.slice(startIndex, endIndex);

    console.log('renderProducts - 分页后显示数量:', paginatedProducts.length);
    console.log('renderProducts - 分页商品:', paginatedProducts);

    tbody.innerHTML = paginatedProducts.map(product => `
        <tr>
            <td>
                <input type="checkbox" class="product-checkbox" value="${product.id}" onchange="updateSelectAllCheckbox()">
            </td>
            <td>${product.code}</td>
            <td>${product.name}</td>
            <td>${product.category || '-'}</td>
            <td>${product.size || '-'}</td>
            <td>${product.price.toFixed(2)} 元</td>
            <td>${product.quantity || 0} 件</td>
            <td>
                <button class="btn btn-warning use-btn" onclick="editProduct(${product.id})">&nbsp;修改&nbsp;</button>
                <button class="btn btn-danger delete-btn" onclick="deleteProduct(${product.id})">删除</button>
            </td>
        </tr>
    `).join('');

    // 添加分页控件
    addProductPagination(totalPages, totalCount);
}

function addProductPagination(totalPages, totalCount) {
    const oldPagination = document.getElementById('productPagination');
    if (oldPagination) {
        oldPagination.remove();
    }

    if (totalPages <= 1) return;

    const pagination = document.createElement('div');
    pagination.id = 'productPagination';
    pagination.className = 'pagination';

    let paginationHTML = `<span class="pagination-info">共 ${totalCount} 条，第 ${currentProductPage}/${totalPages} 页</span>`;

    paginationHTML += `<button class="btn btn-sm" onclick="changeProductPage(${currentProductPage - 1})" ${currentProductPage === 1 ? 'disabled' : ''}>&laquo; 上一页</button>`;

    const maxVisiblePages = 5;
    let startPage = Math.max(1, currentProductPage - Math.floor(maxVisiblePages / 2));
    let endPage = Math.min(totalPages, startPage + maxVisiblePages - 1);

    if (endPage - startPage < maxVisiblePages - 1) {
        startPage = Math.max(1, endPage - maxVisiblePages + 1);
    }

    if (startPage > 1) {
        paginationHTML += `<button class="btn btn-sm" onclick="changeProductPage(1)">1</button>`;
        if (startPage > 2) {
            paginationHTML += `<span class="pagination-ellipsis">...</span>`;
        }
    }

    for (let i = startPage; i <= endPage; i++) {
        paginationHTML += `<button class="btn btn-sm ${i === currentProductPage ? 'active' : ''}" onclick="changeProductPage(${i})">${i}</button>`;
    }

    if (endPage < totalPages) {
        if (endPage < totalPages - 1) {
            paginationHTML += `<span class="pagination-ellipsis">...</span>`;
        }
        paginationHTML += `<button class="btn btn-sm" onclick="changeProductPage(${totalPages})">${totalPages}</button>`;
    }

    paginationHTML += `<button class="btn btn-sm" onclick="changeProductPage(${currentProductPage + 1})" ${currentProductPage === totalPages ? 'disabled' : ''}>下一页 &raquo;</button>`;

    pagination.innerHTML = paginationHTML;

    const table = document.querySelector('#productsTab .member-list');
    if (table) {
        table.parentNode.insertBefore(pagination, table.nextSibling);
    }
}

function changeProductPage(page) {
    currentProductPage = page;
    renderProducts();
}

function searchProducts() {
    currentProductPage = 1;
    renderProducts();
}

function switchProductCategory(category) {
    currentProductCategory = category;
    currentProductPage = 1;

    // 更新标签页状态
    const categoryTabs = document.querySelectorAll('.category-tab');
    categoryTabs.forEach(tab => {
        if (tab.textContent.trim() === (category === 'all' ? '全部' : category)) {
            tab.classList.add('active');
        } else {
            tab.classList.remove('active');
        }
    });

    renderProducts();
}

function switchTab(tab) {
    const tabs = document.querySelectorAll('.tab-btn');
    tabs.forEach(t => t.classList.remove('active'));
    event.target.classList.add('active');

    const contents = document.querySelectorAll('.tab-content');
    contents.forEach(c => c.classList.remove('active'));

    document.getElementById(tab + 'Tab').classList.add('active');

    if (tab === 'statistics') {
        const productTab = document.querySelector('#statisticsTab .category-tab');
        if (productTab) {
            productTab.click();
        }
    } else if (tab === 'members') {
        renderMembers();
    } else if (tab === 'products') {
        renderProducts();
    } else if (tab === 'sales') {
        // 清空销售表单
        clearSalesForm();
    }
}

// 清空销售表单
function clearSalesForm() {
    document.getElementById('salesProductSearch').value = '';
    document.getElementById('salesProductSearchResults').innerHTML = '';
    document.getElementById('salesSelectedProductId').value = '';
    document.getElementById('salesProductCode').value = '';
    document.getElementById('salesProductName').value = '';
    document.getElementById('salesProductCategory').value = '';
    document.getElementById('salesProductSize').value = '';
    document.getElementById('salesProductPrice').value = '';
    document.getElementById('salesQuantity').value = '1';

    // 清空弹窗中的商品价格输入框
    if (document.getElementById('modalProductPrice')) {
        document.getElementById('modalProductPrice').value = '';
    }

    // 重置弹窗状态
    if (document.querySelector('input[name="modalPaymentMethod"][value="wechat"]')) {
        document.querySelector('input[name="modalPaymentMethod"][value="wechat"]').checked = true;
    }
    if (document.querySelectorAll('input[name="modalCombinationPayment"]')) {
        document.querySelectorAll('input[name="modalCombinationPayment"]').forEach(checkbox => {
            checkbox.checked = false;
        });
    }
    if (document.getElementById('modalWechatAmount')) {
        document.getElementById('modalWechatAmount').value = '';
    }
    if (document.getElementById('modalAlipayAmount')) {
        document.getElementById('modalAlipayAmount').value = '';
    }
    if (document.getElementById('modalCashAmount')) {
        document.getElementById('modalCashAmount').value = '';
    }

    // 隐藏弹窗
    if (document.getElementById('paymentModal')) {
        document.getElementById('paymentModal').style.display = 'none';
    }
}

// 会员支付方式变化处理
function onMemberPaymentMethodChange() {
    // 只在会员支付弹窗中查找
    const modal = document.getElementById('memberPaymentModal');
    const selectedPaymentMethod = modal.querySelector('input[name="memberPaymentMethod"]:checked').value;
    const combinationPaymentRow = document.getElementById('memberCombinationPaymentRow');
    const paymentAmountsRow = document.getElementById('memberPaymentAmountsRow');
    const balanceAmountRow = document.getElementById('memberBalanceAmountRow');

    console.log('Selected payment method:', selectedPaymentMethod);
    console.log('Combination payment row:', combinationPaymentRow);
    console.log('Payment amounts row:', paymentAmountsRow);

    if (selectedPaymentMethod === 'combination') {
        console.log('Showing combination payment row');
        if (combinationPaymentRow) {
            combinationPaymentRow.style.display = 'block';
        }
        if (paymentAmountsRow) {
            paymentAmountsRow.style.display = 'none';
        }
        if (balanceAmountRow) {
            balanceAmountRow.style.display = 'none';
        }
    } else if (selectedPaymentMethod === 'balance') {
        // 使用余额时显示余额输入框
        if (balanceAmountRow) {
            balanceAmountRow.style.display = 'block';
        }
        if (combinationPaymentRow) {
            combinationPaymentRow.style.display = 'none';
        }
        if (paymentAmountsRow) {
            paymentAmountsRow.style.display = 'none';
        }
        // 清空组合支付的选择
        modal.querySelectorAll('input[name="memberCombinationPayment"]').forEach(checkbox => {
            checkbox.checked = false;
        });
        // 清空金额输入框
        document.getElementById('memberWechatAmount').value = '';
        document.getElementById('memberAlipayAmount').value = '';
        document.getElementById('memberCashAmount').value = '';
    } else {
        console.log('Hiding combination payment row');
        if (combinationPaymentRow) {
            combinationPaymentRow.style.display = 'none';
        }
        if (paymentAmountsRow) {
            paymentAmountsRow.style.display = 'none';
        }
        if (balanceAmountRow) {
            balanceAmountRow.style.display = 'none';
        }

        // 清空组合支付的选择
        modal.querySelectorAll('input[name="memberCombinationPayment"]').forEach(checkbox => {
            checkbox.checked = false;
        });

        // 清空金额输入框
        document.getElementById('memberWechatAmount').value = '';
        document.getElementById('memberAlipayAmount').value = '';
        document.getElementById('memberCashAmount').value = '';
    }
}

// 会员注册支付方式变化处理
function onMemberRegisterPaymentMethodChange() {
    const selectedPaymentMethod = document.querySelector('input[name="memberPaymentMethod"]:checked').value;
    const combinationPaymentRow = document.getElementById('memberRegisterCombinationPaymentRow');
    const paymentAmountsRow = document.getElementById('memberRegisterPaymentAmountsRow');

    if (selectedPaymentMethod === 'combination') {
        combinationPaymentRow.style.display = 'block';
        paymentAmountsRow.style.display = 'none';
    } else {
        combinationPaymentRow.style.display = 'none';
        paymentAmountsRow.style.display = 'none';

        // 清空组合支付的选择
        document.querySelectorAll('input[name="memberRegisterCombinationPayment"]').forEach(checkbox => {
            checkbox.checked = false;
        });

        // 清空金额输入框
        document.getElementById('memberRegisterWechatAmount').value = '';
        document.getElementById('memberRegisterAlipayAmount').value = '';
        document.getElementById('memberRegisterCashAmount').value = '';
    }
}

// 会员注册组合支付方式变化处理
function onMemberRegisterCombinationPaymentChange() {
    const checkboxes = document.querySelectorAll('input[name="memberRegisterCombinationPayment"]:checked');
    const paymentAmountsRow = document.getElementById('memberRegisterPaymentAmountsRow');

    if (paymentAmountsRow) {
        if (checkboxes.length > 0) {
            paymentAmountsRow.style.display = 'block';

            // 隐藏所有支付金额输入框
            const paymentAmounts = paymentAmountsRow.querySelectorAll('.form-group');
            paymentAmounts.forEach(item => {
                item.style.display = 'none';
            });

            // 显示选中的支付方式对应的输入框
            checkboxes.forEach(checkbox => {
                const value = checkbox.value;
                const amountInputId = `memberRegister${value.charAt(0).toUpperCase() + value.slice(1)}Amount`;
                const amountInput = document.getElementById(amountInputId);
                if (amountInput) {
                    const amountItem = amountInput.parentElement;
                    if (amountItem) {
                        amountItem.style.display = 'block';
                    }
                }
            });
        } else {
            paymentAmountsRow.style.display = 'none';
        }
    }
}

// 会员组合支付方式变化处理
function onMemberCombinationPaymentChange() {
    // 只处理会员支付弹窗的情况
    const modal = document.getElementById('memberPaymentModal');
    if (modal) {
        const checkboxes = modal.querySelectorAll('input[name="memberCombinationPayment"]:checked');
        const paymentAmountsRow = document.getElementById('memberPaymentAmountsRow');

        if (paymentAmountsRow) {
            if (checkboxes.length > 0) {
                paymentAmountsRow.style.display = 'block';

                // 隐藏所有支付金额输入框
                const paymentAmounts = paymentAmountsRow.querySelectorAll('.payment-amount-item');
                paymentAmounts.forEach(item => {
                    item.style.display = 'none';
                });

                // 显示选中的支付方式对应的输入框
                checkboxes.forEach(checkbox => {
                    const value = checkbox.value;
                    let amountInputId;
                    if (value === 'balance') {
                        amountInputId = 'memberBalanceCombinationAmount';
                    } else {
                        amountInputId = `member${value.charAt(0).toUpperCase() + value.slice(1)}Amount`;
                    }
                    const amountInput = document.getElementById(amountInputId);
                    if (amountInput) {
                        const amountItem = amountInput.parentElement;
                        if (amountItem) {
                            amountItem.style.display = 'block';
                        }
                    }
                });
            } else {
                paymentAmountsRow.style.display = 'none';
            }
        }
    }
}

// 显示会员支付弹窗
function showMemberPaymentModal() {
    const productCode = document.getElementById('productCode').value.trim();
    const productName = document.getElementById('productName').value.trim();
    const productCategory = document.getElementById('productCategory').value;
    const productSize = document.getElementById('productSize').value.trim();
    const productPrice = document.getElementById('productPrice').value.trim();

    if (!productCode) {
        alert('请输入商品编号');
        return;
    }
    if (!productName) {
        alert('请输入商品名称');
        return;
    }
    if (!productPrice) {
        alert('请输入商品价格');
        return;
    }

    // 获取会员信息显示当前余额
    const members = loadMembers();
    const member = members.find(m => m.id === usingMemberId);
    const currentBalance = member ? member.amount : 0;

    // 获取会员支付弹窗
    const modal = document.getElementById('memberPaymentModal');

    // 重置支付方式为默认（微信）
    modal.querySelector('input[name="memberPaymentMethod"][value="wechat"]').checked = true;

    // 清空组合支付的选择
    modal.querySelectorAll('input[name="memberCombinationPayment"]').forEach(checkbox => {
        checkbox.checked = false;
    });

    // 清空金额输入框
    document.getElementById('memberWechatAmount').value = '';
    document.getElementById('memberAlipayAmount').value = '';
    document.getElementById('memberCashAmount').value = '';
    document.getElementById('memberBalanceAmount').value = '';
    document.getElementById('memberBalanceCombinationAmount').value = '';

    // 更新当前余额显示
    document.getElementById('currentMemberBalance').textContent = currentBalance.toFixed(2);

    // 隐藏组合支付和金额输入区域
    document.getElementById('memberCombinationPaymentRow').style.display = 'none';
    document.getElementById('memberPaymentAmountsRow').style.display = 'none';
    document.getElementById('memberBalanceAmountRow').style.display = 'none';

    // 显示支付弹窗
    modal.classList.add('show');
}

// 关闭会员支付弹窗
function closeMemberPaymentModal() {
    document.getElementById('memberPaymentModal').classList.remove('show');
}

// 确认会员支付
function confirmMemberPayment() {
    const productCode = document.getElementById('productCode').value.trim();
    const productName = document.getElementById('productName').value.trim();
    const productCategory = document.getElementById('productCategory').value;
    const productSize = document.getElementById('productSize').value.trim();
    const productPrice = document.getElementById('productPrice').value.trim();
    const selectedProductId = document.getElementById('selectedProductId').value;

    // 获取支付方式
    const selectedPaymentMethod = document.querySelector('input[name="memberPaymentMethod"]:checked').value;

    // 处理支付方式
    let paymentDetails = [];
    let balanceDeduction = 0; // 从余额扣除的金额
    const price = parseFloat(productPrice); // 商品价格（用于销售统计）

    const members = loadMembers();
    const member = members.find(m => m.id === usingMemberId);

    if (!member) return;

    if (selectedPaymentMethod === 'balance') {
        // 纯余额支付
        const balanceAmount = parseFloat(document.getElementById('memberBalanceAmount').value) || 0;
        
        if (balanceAmount <= 0) {
            alert('请输入使用余额金额');
            return;
        }
        
        if (balanceAmount > member.amount) {
            alert(`余额不足！当前可用余额：${member.amount.toFixed(2)}元`);
            return;
        }
        
        balanceDeduction = balanceAmount;
        paymentDetails.push({ method: 'balance', amount: balanceAmount });
        
        // 验证支付金额是否等于商品价格
        if (Math.abs(balanceAmount - price) > 0.01) {
            alert(`使用余额金额(${balanceAmount.toFixed(2)}元)与商品价格(${price.toFixed(2)}元)不符！`);
            return;
        }
        
    } else if (selectedPaymentMethod === 'combination') {
        // 组合支付
        const combinationCheckboxes = document.querySelectorAll('input[name="memberCombinationPayment"]:checked');
        const selectedCombinationMethods = Array.from(combinationCheckboxes).map(cb => cb.value);

        if (selectedCombinationMethods.length === 0) {
            alert('请选择至少一种组合支付方式');
            return;
        }

        let totalPayment = 0;

        // 构建支付详情并计算总金额
        selectedCombinationMethods.forEach(method => {
            let amountInputId;
            if (method === 'balance') {
                amountInputId = 'memberBalanceCombinationAmount';
            } else {
                amountInputId = `member${method.charAt(0).toUpperCase() + method.slice(1)}Amount`;
            }
            const amountInput = document.getElementById(amountInputId);
            const amount = parseFloat(amountInput.value) || 0;
            if (amount > 0) {
                paymentDetails.push({ method: method, amount: amount });
                totalPayment += amount;
                if (method === 'balance') {
                    balanceDeduction = amount;
                }
            }
        });

        // 验证总支付金额是否等于商品价格
        if (Math.abs(totalPayment - price) > 0.01) {
            alert(`支付金额总和(${totalPayment.toFixed(2)}元)与商品价格(${price.toFixed(2)}元)不符，请检查！`);
            return;
        }

        // 验证是否至少有一种支付方式有金额
        if (paymentDetails.length === 0) {
            alert('请为至少一种支付方式输入金额');
            return;
        }
        
        // 验证余额支付金额是否超出可用余额
        if (balanceDeduction > member.amount) {
            alert(`余额不足！当前可用余额：${member.amount.toFixed(2)}元`);
            return;
        }
    } else {
        // 单一支付方式（非余额），使用商品价格
        paymentDetails.push({ method: selectedPaymentMethod, amount: price });
    }

    // 会员余额扣除实际使用的余额金额
    member.amount -= balanceDeduction;

    member.history.unshift({
        date: new Date().toLocaleString(),
        amount: balanceDeduction,
        balance: member.amount,
        type: 'use',
        productCode: productCode,
        productName: productName,
        productCategory: productCategory,
        productSize: productSize,
        productPrice: price
    });

    // 如果是从商品列表选择的，则自动删除该商品
    if (selectedProductId) {
        const products = loadProducts();
        const productIndex = products.findIndex(p => p.id == selectedProductId);
        if (productIndex !== -1) {
            // 如果用户没有填写分类，则使用商品的分类
            if (!productCategory) {
                productCategory = products[productIndex].category || '';
            }
        }
    }

    // 扣除商品库存（使用商品ID精准扣除）
    decreaseProductStock(selectedProductId, productCode, 1);

    // 计算非余额支付的金额（会员余额支付不计入销售统计）
    const nonBalanceAmount = price - balanceDeduction;
    
    // 记录到月度统计（只统计非余额支付部分）
    if (nonBalanceAmount > 0) {
        recordProductSaleToMonthlyStats(productCode, productName, productCategory, productSize, nonBalanceAmount);
    }
    recordMemberUsageToMonthlyStats(member.id, member.name, member.phone, balanceDeduction, price);

    // 记录到当日销售（只记录商品销售，不记录会员余额扣除）
    recordProductSaleToDaily(productCode, productName, productCategory, productSize, price, 'member', paymentDetails);

    if (member.amount <= 0) {
        member.amount = 0;
        member.status = 'inactive';
        alert('余额已用完，会员已失效！');
    } else {
        // 显示支付方式信息
        let paymentInfo = '';
        if (paymentDetails.length > 1) {
            paymentInfo = paymentDetails.map(p => `${getPaymentMethodText(p.method)}: ${p.amount.toFixed(2)}元`).join(' + ');
        } else {
            paymentInfo = getPaymentMethodText(paymentDetails[0].method);
        }

        alert(`使用成功，扣除余额${balanceDeduction.toFixed(2)}元，剩余 ${member.amount.toFixed(2)} 元\n支付方式：${paymentInfo}`);
    }

    saveMembers(members);
    renderMembers();

    // 关闭弹窗
    document.getElementById('memberPaymentModal').classList.remove('show');
    document.getElementById('productModal').classList.remove('show');

    // 清空表单
    document.getElementById('productSearch').value = '';
    document.getElementById('productSearchResults').innerHTML = '';
    document.getElementById('productCode').value = '';
    document.getElementById('productName').value = '';
    document.getElementById('productSize').value = '';
    document.getElementById('productPrice').value = '';
    document.getElementById('selectedProductId').value = '';

    // 重置支付方式
    document.querySelector('input[name="memberPaymentMethod"][value="wechat"]').checked = true;
    document.querySelectorAll('input[name="memberCombinationPayment"]').forEach(checkbox => {
        checkbox.checked = false;
    });
    document.getElementById('memberWechatAmount').value = '';
    document.getElementById('memberAlipayAmount').value = '';
    document.getElementById('memberCashAmount').value = '';
    document.getElementById('memberBalanceAmount').value = '';
    document.getElementById('memberBalanceCombinationAmount').value = '';
    document.getElementById('memberCombinationPaymentRow').style.display = 'none';
    document.getElementById('memberPaymentAmountsRow').style.display = 'none';
    document.getElementById('memberBalanceAmountRow').style.display = 'none';
}

// 搜索商品（用于销售）
function searchProductForSales() {
    const keyword = document.getElementById('salesProductSearch').value.trim().toLowerCase();
    const resultsContainer = document.getElementById('salesProductSearchResults');

    if (!keyword) {
        resultsContainer.innerHTML = '';
        return;
    }

    const products = loadProducts();
    const filteredProducts = products.filter(product =>
        product.code.toLowerCase().includes(keyword) ||
        product.name.toLowerCase().includes(keyword)
    );

    if (filteredProducts.length === 0) {
        resultsContainer.innerHTML = '<div class="search-result-item" style="color: #999;">未找到匹配的商品</div>';
        return;
    }

    resultsContainer.innerHTML = filteredProducts.map(product => `
        <div class="search-result-item" onclick="selectProductForSales(${product.id})">
            <div class="search-result-main">
                <span class="product-code">${product.code}</span>
                <span class="product-name">${product.name}</span>
            </div>
            <div class="search-result-details">
                <span class="product-category">${product.category || '未分类'}</span>
                <span class="product-size">尺码: ${product.size || '-'}</span>
                <span class="product-price">${product.price.toFixed(2)}元</span>
            </div>
        </div>
    `).join('');
}

// 选择商品（用于销售）
function selectProductForSales(productId) {
    const products = loadProducts();
    const product = products.find(p => p.id == productId);

    if (product) {
        document.getElementById('salesProductCode').value = product.code;
        document.getElementById('salesProductName').value = product.name;
        // 设置分类下拉框 - 使用动态加载的分类列表
        const categorySelect = document.getElementById('salesProductCategory');
        const validCategories = loadCategories();
        if (product.category && validCategories.includes(product.category)) {
            categorySelect.value = product.category;
        } else {
            categorySelect.value = '';
        }
        document.getElementById('salesProductSize').value = product.size || '';
        document.getElementById('salesProductPrice').value = product.price;
        document.getElementById('salesSelectedProductId').value = product.id;
        document.getElementById('salesProductSearchResults').innerHTML = '';
        document.getElementById('salesProductSearch').value = product.name;

        // 更新弹窗中的商品价格
        if (document.getElementById('modalProductPrice')) {
            document.getElementById('modalProductPrice').value = product.price;
        }
    }
}

// 确认非会员销售
function confirmNonMemberSale() {
    const productCode = document.getElementById('salesProductCode').value.trim();
    const productName = document.getElementById('salesProductName').value.trim();
    const productCategory = document.getElementById('salesProductCategory').value.trim();
    const productSize = document.getElementById('salesProductSize').value.trim();
    const productPrice = parseFloat(document.getElementById('salesProductPrice').value);
    const quantity = parseInt(document.getElementById('salesQuantity').value) || 1;

    if (!productCode) {
        alert('请输入商品编号');
        return;
    }
    if (!productName) {
        alert('请输入商品名称');
        return;
    }
    if (isNaN(productPrice) || productPrice < 0) {
        alert('请点击支付金额选择支付方式');
        return;
    }
    if (quantity < 1) {
        alert('销售数量至少为1');
        return;
    }

    // 销售已经在支付弹窗中处理
    // 这里只需要显示成功信息
    alert('销售成功！');

    // 清空表单
    clearSalesForm();
}





function calculateMemberStatistics(yearMonth) {
    const stats = loadMonthlyStatistics();
    const members = loadMembers();
    const memberDataMap = {};
    let activeMemberCount = 0;

    // 首先初始化所有会员
    members.forEach(member => {
        memberDataMap[member.id] = {
            id: member.id,
            name: member.name,
            phone: member.phone,
            consumptionCount: 0,
            consumptionAmount: 0,
            registrationAmount: 0,
            remainingAmount: member.amount || 0
        };
    });

    // 然后更新当月有活动的会员数据
    if (stats[yearMonth] && stats[yearMonth].memberUsage && stats[yearMonth].memberUsage.length > 0) {
        stats[yearMonth].memberUsage.forEach(usage => {
            const key = usage.memberId;
            if (memberDataMap[key]) {
                memberDataMap[key].consumptionCount += usage.usageCount || 0;
                memberDataMap[key].consumptionAmount += usage.productAmount || 0;
                memberDataMap[key].registrationAmount += usage.registrationAmount || 0;
                // 统计活跃会员（当月有消费或登记的会员）
                if (usage.usageCount > 0 || usage.registrationAmount > 0) {
                    memberDataMap[key].isActive = true;
                }
            }
        });
    }

    // 转换为数组并统计活跃会员数
    const memberData = Object.values(memberDataMap);
    activeMemberCount = memberData.filter(m => m.isActive).length;

    // 按消费金额和登记金额排序
    memberData.sort((a, b) => {
        const aTotal = a.consumptionAmount + a.registrationAmount;
        const bTotal = b.consumptionAmount + b.registrationAmount;
        return bTotal - aTotal;
    });

    return {
        memberData,
        activeMemberCount,
        totalMemberCount: memberData.length
    };
}

function renderMemberStatistics(yearMonth) {
    const statistics = calculateMemberStatistics(yearMonth);
    const tbody = document.getElementById('memberStatisticsTable');
    const pagination = document.getElementById('memberUsagePagination');

    document.getElementById('activeMemberCount').textContent = statistics.activeMemberCount + ' / ' + statistics.totalMemberCount + ' 人';

    if (!statistics.memberData || statistics.memberData.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;color:#888;">暂无会员记录</td></tr>';
        pagination.innerHTML = '';
        return;
    }

    // 分页计算
    const totalPages = Math.ceil(statistics.memberData.length / pageSize);
    const startIndex = (currentMemberUsagePage - 1) * pageSize;
    const endIndex = Math.min(startIndex + pageSize, statistics.memberData.length);
    const paginatedData = statistics.memberData.slice(startIndex, endIndex);

    tbody.innerHTML = paginatedData.map(item => `
        <tr>
            <td>${item.name}</td>
            <td>${item.phone}</td>
            <td>${item.consumptionCount} 次</td>
            <td>${item.consumptionAmount.toFixed(2)} 元</td>
            <td class="amount-display">${item.remainingAmount.toFixed(2)} 元</td>
        </tr>
    `).join('');

    // 渲染分页控件
    renderMemberUsagePagination(totalPages);
}

// 渲染会员使用分页控件
function renderMemberUsagePagination(totalPages) {
    const pagination = document.getElementById('memberUsagePagination');

    if (totalPages <= 1) {
        pagination.innerHTML = '';
        return;
    }

    let paginationHTML = `<button class="btn btn-sm" onclick="changeMemberUsagePage(${currentMemberUsagePage - 1})" ${currentMemberUsagePage === 1 ? 'disabled' : ''}>&laquo; 上一页</button>`;

    for (let i = 1; i <= totalPages; i++) {
        if (i === currentMemberUsagePage) {
            paginationHTML += `<button class="btn btn-sm btn-primary" onclick="changeMemberUsagePage(${i})">${i}</button>`;
        } else {
            paginationHTML += `<button class="btn btn-sm" onclick="changeMemberUsagePage(${i})">${i}</button>`;
        }
    }

    paginationHTML += `<button class="btn btn-sm" onclick="changeMemberUsagePage(${currentMemberUsagePage + 1})" ${currentMemberUsagePage === totalPages ? 'disabled' : ''}>下一页 &raquo;</button>`;

    pagination.innerHTML = paginationHTML;
}

// 切换会员使用页码
function changeMemberUsagePage(page) {
    currentMemberUsagePage = page;
    const monthSelect = document.getElementById('memberMonthSelect');
    if (monthSelect.value) {
        renderMemberStatistics(monthSelect.value);
    }
}

// 切换赠品详情的展开/折叠
function toggleGiftDetails(button) {
    const row = button.closest('tr');
    const giftRow = row.nextElementSibling;

    if (giftRow && giftRow.classList.contains('gift-details-row')) {
        if (giftRow.style.display === 'none') {
            giftRow.style.display = 'table-row';
            button.textContent = '▲';
        } else {
            giftRow.style.display = 'none';
            button.textContent = '▼';
        }
    }
}

function switchStatisticsTab(tab, evt) {
    const tabs = document.querySelectorAll('#statisticsTab .category-tab');
    tabs.forEach(t => t.classList.remove('active'));
    evt.target.classList.add('active');

    const subtabs = document.querySelectorAll('.statistics-subtab');
    subtabs.forEach(s => s.classList.remove('active'));

    if (tab === 'daily') {
        document.getElementById('dailyStatistics').classList.add('active');
        renderDailyStatistics();
    } else if (tab === 'members') {
        document.getElementById('membersStatistics').classList.add('active');
        initMemberStatistics();
    } else if (tab === 'monthly') {
        document.getElementById('monthlyStatistics').classList.add('active');
        initMonthlyStatistics();
    } else if (tab === 'yearly') {
        document.getElementById('yearlyStatistics').classList.add('active');
        initYearlyStatistics();
    }
}

// 切换商品销售子标签
function switchSalesSubtab(subtab, evt) {
    const tabs = document.querySelectorAll('#salesTab .category-tab');
    tabs.forEach(t => t.classList.remove('active'));
    evt.target.classList.add('active');

    const subtabs = document.querySelectorAll('.sales-subtab');
    subtabs.forEach(s => s.classList.remove('active'));

    if (subtab === 'sales') {
        document.getElementById('salesSubtab').classList.add('active');
    } else if (subtab === 'refund') {
        document.getElementById('refundSubtab').classList.add('active');
    }
}

// 处理商品退款
function processProductRefund() {
    const expenseAmount = parseFloat(document.getElementById('refundProductPrice').value) || 0;

    if (expenseAmount <= 0) {
        alert('请输入有效的支出金额');
        return;
    }

    // 记录支出到当日销售
    const sales = loadDailySales();
    const now = new Date();
    const expenseRecord = {
        id: Date.now(),
        date: now.toLocaleDateString(),
        time: now.toLocaleTimeString(),
        productCode: 'EXPENSE',
        productName: '单次支出',
        productCategory: '其他',
        productSize: '',
        productPrice: -expenseAmount,
        saleType: 'expense',
        paymentMethod: 'cash',
        paymentDetails: [{ method: 'cash', amount: -expenseAmount }],
        timestamp: now.toISOString()
    };
    sales.push(expenseRecord);
    saveDailySales(sales);

    // 记录到月度统计（减去支出金额）
    const yearMonth = getCurrentYearMonth();
    const stats = loadMonthlyStatistics();
    if (!stats[yearMonth]) {
        stats[yearMonth] = {
            totalSales: 0,
            productSales: [],
            memberUsage: [],
            activeMemberCount: 0
        };
    }
    stats[yearMonth].totalSales = Math.max(0, stats[yearMonth].totalSales - expenseAmount);
    saveMonthlyStatistics(stats);

    // 清空输入框
    document.getElementById('refundProductPrice').value = '';

    alert(`支出记录成功！\n支出金额：${expenseAmount}元`);
}

// 初始化会员使用统计
function initMemberStatistics() {
    updateMemberMonthSelectOptions();
    // 默认选择当前月份
    const currentMonth = getCurrentYearMonth();
    const monthSelect = document.getElementById('memberMonthSelect');
    if (monthSelect.querySelector(`option[value="${currentMonth}"]`)) {
        monthSelect.value = currentMonth;
        renderMemberStatistics(currentMonth);
    } else if (monthSelect.options.length > 1) {
        // 如果没有当前月份，选择第一个可用月份
        monthSelect.selectedIndex = 1;
        renderMemberStatistics(monthSelect.value);
    } else {
        // 无数据
        const tbody = document.getElementById('memberStatisticsTable');
        const pagination = document.getElementById('memberUsagePagination');
        tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;color:#888;">暂无会员消费记录</td></tr>';
        pagination.innerHTML = '';
        document.getElementById('activeMemberCount').textContent = '0 人';
    }
}

// 更新会员使用统计月份选择器选项
function updateMemberMonthSelectOptions() {
    const monthSelect = document.getElementById('memberMonthSelect');
    const months = getAllMonths();

    // 保留第一个默认选项
    monthSelect.innerHTML = '<option value="">-- 请选择月份 --</option>';

    months.forEach(month => {
        const option = document.createElement('option');
        option.value = month;
        option.textContent = formatYearMonth(month);
        monthSelect.appendChild(option);
    });
}

// 会员使用统计月份选择变化
function onMemberMonthSelectChange() {
    const monthSelect = document.getElementById('memberMonthSelect');
    const selectedMonth = monthSelect.value;
    if (selectedMonth) {
        renderMemberStatistics(selectedMonth);
    }
}

// 初始化月度统计
function initMonthlyStatistics() {
    updateMonthSelectOptions();
    // 默认选择当前月份
    const currentMonth = getCurrentYearMonth();
    const monthSelect = document.getElementById('monthSelect');
    if (monthSelect.querySelector(`option[value="${currentMonth}"]`)) {
        monthSelect.value = currentMonth;
        renderMonthlyStatistics(currentMonth);
    } else if (monthSelect.options.length > 1) {
        monthSelect.selectedIndex = 1;
        renderMonthlyStatistics(monthSelect.value);
    } else {
        showNoMonthlyData();
    }
}

// 初始化年度统计
function initYearlyStatistics() {
    updateYearSelectOptions();
    // 默认选择当前年份
    const currentYear = new Date().getFullYear().toString();
    const yearSelect = document.getElementById('yearSelect');
    if (yearSelect.querySelector(`option[value="${currentYear}"]`)) {
        yearSelect.value = currentYear;
        renderYearlyStatistics(currentYear);
    } else if (yearSelect.options.length > 1) {
        yearSelect.selectedIndex = 1;
        renderYearlyStatistics(yearSelect.value);
    } else {
        showNoYearlyData();
    }
}

// 更新年份选择器选项
function updateYearSelectOptions() {
    const yearSelect = document.getElementById('yearSelect');
    const years = getAllYears();
    
    // 清空现有选项
    yearSelect.innerHTML = '<option value="">-- 请选择年份 --</option>';
    
    // 添加年份选项
    years.forEach(year => {
        const option = document.createElement('option');
        option.value = year;
        option.textContent = year + '年';
        yearSelect.appendChild(option);
    });
}

// 获取所有有数据的年份
function getAllYears() {
    const stats = loadMonthlyStatistics();
    const years = new Set();
    
    Object.keys(stats).forEach(yearMonth => {
        const year = yearMonth.split('-')[0];
        years.add(year);
    });
    
    return Array.from(years).sort().reverse();
}

// 年份选择变化
function onYearSelectChange() {
    const yearSelect = document.getElementById('yearSelect');
    const selectedYear = yearSelect.value;
    
    if (selectedYear) {
        renderYearlyStatistics(selectedYear);
    } else {
        showNoYearlyData();
    }
}

// 显示无年度数据
function showNoYearlyData() {
    document.getElementById('yearlyStatsContent').style.display = 'none';
    document.getElementById('noYearlyData').style.display = 'block';
}

// 渲染年度统计
function renderYearlyStatistics(year) {
    const stats = getYearlyStats(year);
    
    if (!stats || stats.months.length === 0) {
        showNoYearlyData();
        return;
    }
    
    document.getElementById('yearlyStatsContent').style.display = 'block';
    document.getElementById('noYearlyData').style.display = 'none';
    
    // 更新汇总数据
    document.getElementById('yearlyTotalSales').textContent = stats.totalSales.toFixed(2) + ' 元';
    document.getElementById('yearlyMinSales').textContent = stats.minSales.toFixed(2) + ' 元 (' + stats.minSalesMonth + ')';
    document.getElementById('yearlyMaxSales').textContent = stats.maxSales.toFixed(2) + ' 元 (' + stats.maxSalesMonth + ')';

    
    // 渲染柱状图
    renderYearlySalesChart(stats);
    
    // 渲染月度销售明细
    renderYearlySalesTable(stats);
}

// 获取年度统计数据
function getYearlyStats(year) {
    const monthlyStats = loadMonthlyStatistics();
    const months = [];
    let totalSales = 0;
    let maxSales = 0;
    let maxSalesMonth = '';
    let minSales = Infinity;
    let minSalesMonth = '';
    
    // 遍历12个月
    for (let month = 1; month <= 12; month++) {
        const monthStr = String(month).padStart(2, '0');
        const yearMonth = `${year}-${monthStr}`;
        const monthName = `${month}月`;
        
        if (monthlyStats[yearMonth]) {
            const sales = monthlyStats[yearMonth].totalSales || 0;
            months.push({
                month: monthStr,
                monthName: monthName,
                sales: sales
            });
            totalSales += sales;
            
            if (sales > maxSales) {
                maxSales = sales;
                maxSalesMonth = monthName;
            }
            
            if (sales < minSales) {
                minSales = sales;
                minSalesMonth = monthName;
            }
        } else {
            const sales = 0;
            months.push({
                month: monthStr,
                monthName: monthName,
                sales: sales
            });
            
            if (sales < minSales) {
                minSales = sales;
                minSalesMonth = monthName;
            }
        }
    }
    
    return {
        year: year,
        months: months,
        totalSales: totalSales,
        maxSales: maxSales,
        maxSalesMonth: maxSalesMonth || '无',
        minSales: minSales === Infinity ? 0 : minSales,
        minSalesMonth: minSalesMonth || '无'
    };
}

// 渲染年度销售柱状图
function renderYearlySalesChart(stats) {
    const ctx = document.getElementById('yearlySalesChart').getContext('2d');

    // 销毁之前的图表
    if (window.yearlyChart) {
        window.yearlyChart.destroy();
    }

    // 准备数据
    const labels = stats.months.map(m => m.monthName);
    const data = stats.months.map(m => m.sales);
    const percentages = stats.months.map(m => {
        return stats.totalSales > 0 ? ((m.sales / stats.totalSales) * 100).toFixed(1) : '0.0';
    });

    // 创建图表
    window.yearlyChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: labels,
            datasets: [{
                label: '销售额（元）',
                data: data,
                backgroundColor: 'rgba(102, 126, 234, 0.6)',
                borderColor: 'rgba(102, 126, 234, 1)',
                borderWidth: 1
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                y: {
                    beginAtZero: true,
                    title: {
                        display: true,
                        text: '销售额（元）'
                    }
                },
                x: {
                    title: {
                        display: true,
                        text: '月份'
                    }
                }
            },
            plugins: {
                title: {
                    display: true,
                    text: `${stats.year}年销售趋势`,
                    font: {
                        size: 16
                    }
                },
                legend: {
                    display: false
                },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            const index = context.dataIndex;
                            return `销售额: ${context.raw.toFixed(2)} 元 (${percentages[index]}%)`;
                        }
                    }
                }
            }
        }
    });
}

// 更新月份选择器选项
function updateMonthSelectOptions() {
    const monthSelect = document.getElementById('monthSelect');
    const months = getAllMonths();

    // 保留第一个默认选项
    monthSelect.innerHTML = '<option value="">-- 请选择月份 --</option>';

    months.forEach(month => {
        const option = document.createElement('option');
        option.value = month;
        option.textContent = formatYearMonth(month);
        monthSelect.appendChild(option);
    });
}

// 格式化年月显示
function formatYearMonth(yearMonth) {
    const [year, month] = yearMonth.split('-');
    return `${year}年${month}月`;
}

// 切换月度统计明细标签
function switchMonthlyDetailTab(tab) {
    const tabs = document.querySelectorAll('.monthly-detail-tabs .monthly-tab');
    tabs.forEach(t => t.classList.remove('active'));
    event.target.classList.add('active');

    const contents = document.querySelectorAll('.monthly-detail-content');
    contents.forEach(c => c.classList.remove('active'));

    if (tab === 'product') {
        document.getElementById('monthlyProductDetail').classList.add('active');
    } else if (tab === 'member') {
        document.getElementById('monthlyMemberDetail').classList.add('active');
    }
}

// 渲染当日销售统计
function renderDailyStatistics() {
    const todaySales = getTodaySales();
    const tbody = document.getElementById('dailySalesTable');
    const pagination = document.getElementById('dailyPagination');

    let totalSales = 0;
    let wechatAmount = 0;
    let alipayAmount = 0;
    let cashAmount = 0;

    if (todaySales.length === 0) {
        document.getElementById('dailyTotalSales').textContent = '0.00 元';
        document.getElementById('dailyWechatAmount').textContent = '0.00 元';
        document.getElementById('dailyAlipayAmount').textContent = '0.00 元';
        document.getElementById('dailyCashAmount').textContent = '0.00 元';
        document.getElementById('dailySalesCount').textContent = '0';
        tbody.innerHTML = '';
        pagination.innerHTML = '';
        document.getElementById('noDailyData').style.display = 'block';
        return;
    }

    document.getElementById('noDailyData').style.display = 'none';

    // 计算总计和每种支付方式的金额（排除赠品和余额支付）
    let actualSalesCount = 0;
    todaySales.forEach(sale => {
        // 赠品不计入销售统计
        if (sale.saleType === 'gift') {
            return;
        }

        // 根据记录类型和数量计算销售数量
        if (sale.saleType === 'refund' || sale.saleType === 'member_cancel') {
            actualSalesCount += (sale.quantity || -1); // 退款/退会员数量为负数，直接相加
        } else {
            actualSalesCount += (sale.quantity || 1);
        }

        // 计算每种支付方式的金额，并统计非余额支付的总销售额
        if (sale.paymentDetails && sale.paymentDetails.length > 0) {
            let nonBalanceAmount = 0;
            sale.paymentDetails.forEach(payment => {
                if (payment.method === 'wechat') {
                    wechatAmount += payment.amount || 0;
                    nonBalanceAmount += payment.amount || 0;
                } else if (payment.method === 'alipay') {
                    alipayAmount += payment.amount || 0;
                    nonBalanceAmount += payment.amount || 0;
                } else if (payment.method === 'cash') {
                    cashAmount += payment.amount || 0;
                    nonBalanceAmount += payment.amount || 0;
                }
                // 余额支付不统计
            });
            totalSales += nonBalanceAmount;
        } else if (sale.paymentMethod) {
            // 兼容旧的只有单一支付方式的数据
            if (sale.paymentMethod === 'wechat') {
                wechatAmount += sale.productPrice || 0;
                totalSales += sale.productPrice || 0;
            } else if (sale.paymentMethod === 'alipay') {
                alipayAmount += sale.productPrice || 0;
                totalSales += sale.productPrice || 0;
            } else if (sale.paymentMethod === 'cash') {
                cashAmount += sale.productPrice || 0;
                totalSales += sale.productPrice || 0;
            }
            // 余额支付不统计
        }
    });

    document.getElementById('dailyTotalSales').textContent = totalSales.toFixed(2) + ' 元';
    document.getElementById('dailyWechatAmount').textContent = wechatAmount.toFixed(2) + ' 元';
    document.getElementById('dailyAlipayAmount').textContent = alipayAmount.toFixed(2) + ' 元';
    document.getElementById('dailyCashAmount').textContent = cashAmount.toFixed(2) + ' 元';
    document.getElementById('dailySalesCount').textContent = Math.max(0, actualSalesCount);

    // 过滤掉赠品类型的记录（赠品通过展开/折叠功能显示）
    const nonGiftSales = todaySales.filter(sale => sale.saleType !== 'gift');

    // 按时间倒序排列
    const sortedSales = [...nonGiftSales].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

    // 分页计算
    const totalPages = Math.ceil(sortedSales.length / pageSize);
    const startIndex = (currentDailySalesPage - 1) * pageSize;
    const endIndex = Math.min(startIndex + pageSize, sortedSales.length);
    const paginatedSales = sortedSales.slice(startIndex, endIndex);

    // 生成销售记录HTML
    let html = '';
    paginatedSales.forEach(sale => {
        // 检查是否是会员登记记录
        const isMemberRegistration = sale.productName.includes('会员登记');
        
        // 如果是会员登记，查找相关的赠品记录
        let giftSales = [];
        if (isMemberRegistration) {
            const memberName = sale.productName.replace('会员登记 - ', '');
            giftSales = todaySales.filter(gift =>
                gift.saleType === 'gift' &&
                gift.memberName === memberName
            );
        }
        
        // 只有会员登记且有赠品记录时才显示展开按钮
        const canExpand = isMemberRegistration && giftSales.length > 0;

        // 生成主行
        html += `
            <tr class="sale-row ${canExpand ? 'member-registration' : ''}" data-member-name="${sale.productName.replace('会员登记 - ', '')}">
                <td>${sale.time}</td>
                <td>
                    ${canExpand ?
                `<div class="expandable-row">
                            <span>${sale.productName}</span>
                            <button class="expand-btn" onclick="toggleGiftDetails(this)">▼</button>
                        </div>` :
                sale.productName
            }
                </td>
                <td style="color: ${sale.saleType === 'refund' || sale.saleType === 'member_cancel' || sale.saleType === 'expense' ? '#e74c3c' : 'inherit'};">${sale.productPrice.toFixed(2)} 元</td>
                <td>
                    <span class="${sale.saleType === 'member' ? 'type-member' : sale.saleType === 'gift' ? 'type-gift' : sale.saleType === 'refund' || sale.saleType === 'member_cancel' ? 'type-refund' : sale.saleType === 'expense' ? 'type-expense' : 'type-nonmember'}">
                        ${sale.saleType === 'member' ? '会员' : sale.saleType === 'gift' ? '赠品' : sale.saleType === 'refund' ? '退款' : sale.saleType === 'member_cancel' ? '退会员' : sale.saleType === 'expense' ? '支出' : '非会员'}
                    </span>
                </td>
                <td>
                    ${(() => {
                        if (sale.paymentMethod === 'combination' && sale.paymentDetails && sale.paymentDetails.length > 0) {
                            // 过滤掉余额支付
                            const filteredPayments = sale.paymentDetails.filter(p => p.method !== 'balance');
                            if (filteredPayments.length > 0) {
                                return filteredPayments.map(p => `<span class="payment-method-tag ${p.method}">${getPaymentMethodText(p.method)}: ${p.amount.toFixed(2)}元</span>`).join(' + ');
                            } else {
                                // 如果只有余额支付，则显示"余额支付"
                                return '<span class="payment-method-tag balance">余额支付</span>';
                            }
                        } else if (sale.paymentMethod !== 'balance') {
                            return `<span class="payment-method-tag ${sale.paymentMethod}">${getPaymentMethodText(sale.paymentMethod)}</span>`;
                        } else {
                            return '<span class="payment-method-tag balance">余额支付</span>';
                        }
                    })()}
                </td>
            </tr>
        `;

        // 如果是会员登记且有赠品记录，添加赠品详情行（默认隐藏）
        if (canExpand) {
            html += `
                <tr class="gift-details-row" style="display: none;">
                    <td colspan="9" class="gift-details">
                        <h5>赠送商品：</h5>
                        <table class="gift-table">
                            <thead>
                                <tr>
                                    <th>时间</th>
                                    <th>商品编号</th>
                                    <th>商品名称</th>
                                    <th>商品分类</th>
                                    <th>尺码号</th>
                                    <th>价格</th>
                                    <th>数量</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${giftSales.map(gift => `
                                    <tr>
                                        <td>${gift.time}</td>
                                        <td>${gift.productCode}</td>
                                        <td>${gift.productName}</td>
                                        <td>${gift.productCategory || '-'}</td>
                                        <td>${gift.productSize || '-'}</td>
                                        <td>${gift.productPrice.toFixed(2)} 元</td>
                                        <td>${gift.quantity || 1}</td>
                                    </tr>
                                `).join('')}
                            </tbody>
                        </table>
                    </td>
                </tr>
            `;
        }
    });

    tbody.innerHTML = html;

    // 渲染分页控件
    renderDailySalesPagination(totalPages);
}

// 渲染当日销售分页控件
function renderDailySalesPagination(totalPages) {
    const pagination = document.getElementById('dailyPagination');

    if (totalPages <= 1) {
        pagination.innerHTML = '';
        return;
    }

    let paginationHTML = `<button class="btn btn-sm" onclick="changeDailySalesPage(${currentDailySalesPage - 1})" ${currentDailySalesPage === 1 ? 'disabled' : ''}>&laquo; 上一页</button>`;

    for (let i = 1; i <= totalPages; i++) {
        if (i === currentDailySalesPage) {
            paginationHTML += `<button class="btn btn-sm btn-primary" onclick="changeDailySalesPage(${i})">${i}</button>`;
        } else {
            paginationHTML += `<button class="btn btn-sm" onclick="changeDailySalesPage(${i})">${i}</button>`;
        }
    }

    paginationHTML += `<button class="btn btn-sm" onclick="changeDailySalesPage(${currentDailySalesPage + 1})" ${currentDailySalesPage === totalPages ? 'disabled' : ''}>下一页 &raquo;</button>`;

    pagination.innerHTML = paginationHTML;
}

// 切换当日销售页码
function changeDailySalesPage(page) {
    currentDailySalesPage = page;
    renderDailyStatistics();
}

// 导出当日销售到Word
function exportDailySalesToWord() {
    const todaySales = getTodaySales();

    if (todaySales.length === 0) {
        alert('当日无销售数据，无法导出');
        return;
    }

    // 计算统计数据（排除赠品）
    let totalSales = 0;
    let totalQuantity = 0;
    let wechatAmount = 0;
    let alipayAmount = 0;
    let cashAmount = 0;

    todaySales.forEach(sale => {
        // 赠品不计入数量和销售额统计
        if (sale.saleType === 'gift') {
            return;
        }

        totalQuantity += sale.quantity || 1;

        // 计算每种支付方式的金额，并统计非余额支付的总销售额
        if (sale.paymentDetails && sale.paymentDetails.length > 0) {
            let nonBalanceAmount = 0;
            sale.paymentDetails.forEach(payment => {
                if (payment.method === 'wechat') {
                    wechatAmount += payment.amount || 0;
                    nonBalanceAmount += payment.amount || 0;
                } else if (payment.method === 'alipay') {
                    alipayAmount += payment.amount || 0;
                    nonBalanceAmount += payment.amount || 0;
                } else if (payment.method === 'cash') {
                    cashAmount += payment.amount || 0;
                    nonBalanceAmount += payment.amount || 0;
                }
                // 余额支付不统计
            });
            totalSales += nonBalanceAmount;
        } else if (sale.paymentMethod) {
            // 兼容旧的只有单一支付方式的数据
            if (sale.paymentMethod === 'wechat') {
                wechatAmount += sale.productPrice || 0;
                totalSales += sale.productPrice || 0;
            } else if (sale.paymentMethod === 'alipay') {
                alipayAmount += sale.productPrice || 0;
                totalSales += sale.productPrice || 0;
            } else if (sale.paymentMethod === 'cash') {
                cashAmount += sale.productPrice || 0;
                totalSales += sale.productPrice || 0;
            }
            // 余额支付不统计
        }
    });

    // 按时间倒序排列
    const sortedSales = [...todaySales].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

    // 生成HTML内容
    let htmlContent = `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <title>当日销售统计</title>
    <style>
        body { font-family: SimSun, serif; margin: 20px; }
        h1 { text-align: center; color: #333; }
        .summary { margin: 30px 0; padding: 20px; border: 1px solid #ccc; }
        .summary table { width: 100%; border-collapse: collapse; }
        .summary td { padding: 10px; border: 1px solid #ccc; }
        .summary .label { font-weight: bold; background-color: #f5f5f5; }
        .details { margin: 30px 0; }
        .details table { width: 100%; border-collapse: collapse; }
        .details th, .details td { padding: 10px; border: 1px solid #ccc; text-align: center; }
        .details th { background-color: #f5f5f5; font-weight: bold; }
        .footer { margin-top: 50px; text-align: right; font-style: italic; }
    </style>
</head>
<body>
    <h1>当日销售统计</h1>
    <div class="summary">
        <table>
            <tr>
                <td class="label">统计日期</td>
                <td>${new Date().toLocaleDateString()}</td>
                <td class="label">使用次数</td>
                <td>${totalQuantity} 次</td>
            </tr>
            <tr>
                <td class="label">当日总销售额</td>
                <td>${totalSales.toFixed(2)} 元</td>
                <td class="label">微信支付</td>
                <td>${wechatAmount.toFixed(2)} 元</td>
            </tr>
            <tr>
                <td class="label">支付宝支付</td>
                <td>${alipayAmount.toFixed(2)} 元</td>
                <td class="label">现金支付</td>
                <td>${cashAmount.toFixed(2)} 元</td>
            </tr>
        </table>
    </div>
    <div class="details">
        <h2>销售明细</h2>
        <table>
            <tr>
                <th>时间</th>
                <th>摘要</th>
                <th>金额</th>
                <th>类型</th>
                <th>支付方式</th>
            </tr>
`;

    // 添加销售明细
    sortedSales.forEach(sale => {
        let paymentInfo = '';
        if (sale.paymentDetails && sale.paymentDetails.length > 0) {
            // 过滤掉余额支付，只显示实际支付方式
            const filteredPayments = sale.paymentDetails.filter(p => p.method !== 'balance');
            if (filteredPayments.length > 0) {
                paymentInfo = filteredPayments.map(p => `${getPaymentMethodText(p.method)}: ${p.amount.toFixed(2)}元`).join('<br>');
            } else {
                paymentInfo = '余额支付';
            }
        } else {
            paymentInfo = sale.paymentMethod !== 'balance' ? getPaymentMethodText(sale.paymentMethod) : '余额支付';
        }

        // 获取销售类型显示文本
        let saleTypeText = '非会员';
        if (sale.saleType === 'member') {
            saleTypeText = '会员';
        } else if (sale.saleType === 'gift') {
            saleTypeText = '赠品';
        } else if (sale.saleType === 'refund') {
            saleTypeText = '退款';
        } else if (sale.saleType === 'member_cancel') {
            saleTypeText = '退会员';
        } else if (sale.saleType === 'expense') {
            saleTypeText = '支出';
        }

        htmlContent += `
            <tr>
                <td>${sale.time}</td>
                <td>${sale.productName}</td>
                <td>${(sale.productPrice || 0).toFixed(2)}</td>
                <td>${saleTypeText}</td>
                <td>${paymentInfo}</td>
            </tr>
`;
    });

    htmlContent += `
        </table>
    </div>
    <div class="footer">
        生成时间: ${new Date().toLocaleString()}
    </div>
</body>
</html>
`;

    // 创建Blob对象
    const blob = new Blob([htmlContent], { type: 'application/msword' });

    // 创建下载链接
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `当日销售统计_${new Date().toISOString().split('T')[0]}.doc`;

    // 触发下载
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

// 月份选择变化处理
function onMonthSelectChange() {
    const monthSelect = document.getElementById('monthSelect');
    const selectedMonth = monthSelect.value;

    if (selectedMonth) {
        renderMonthlyStatistics(selectedMonth);
    } else {
        showNoMonthlyData();
    }
}

// 渲染月度统计数据
function renderMonthlyStatistics(yearMonth) {
    const stats = getMonthlyStats(yearMonth);

    if (!stats) {
        showNoMonthlyData();
        return;
    }

    document.getElementById('monthlyStatsContent').style.display = 'block';
    document.getElementById('noMonthlyData').style.display = 'none';

    // 更新汇总数据
    document.getElementById('monthlyTotalSales').textContent = stats.totalSales.toFixed(2) + ' 元';
    
    document.getElementById('monthlyActiveMembers').textContent = stats.activeMemberCount + ' 人';

    // 渲染商品销售明细（带分页）
    renderMonthlyProductSales(stats.productSales);

    // 渲染会员使用明细（带分页）
    renderMonthlyMemberUsage(stats.memberUsage);
}

// 渲染月度盈利明细（带分页）
function renderMonthlyProductSales(productSales) {
    const productTbody = document.getElementById('monthlyProductTable');
    const pagination = document.getElementById('monthlyProductPagination');

    // 获取当前选择的月份
    const monthSelect = document.getElementById('monthSelect');
    const selectedMonth = monthSelect.value;

    // 从每日销售记录中获取该月份的所有销售记录
    const allSales = loadDailySales();
    const monthlySales = allSales.filter(sale => {
        if (!sale.timestamp) return false;
        const saleDate = new Date(sale.timestamp);
        const saleMonth = saleDate.toISOString().slice(0, 7);
        return saleMonth === selectedMonth;
    });

    if (monthlySales.length === 0) {
        productTbody.innerHTML = '<tr><td colspan="5" style="text-align:center;color:#888;">暂无销售记录</td></tr>';
        pagination.innerHTML = '';
        return;
    }

    // 按时间排序（最新的在前）
    const sortedSales = [...monthlySales].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

    // 分页计算
    const totalPages = Math.ceil(sortedSales.length / pageSize);
    const startIndex = (currentMonthlyProductPage - 1) * pageSize;
    const endIndex = Math.min(startIndex + pageSize, sortedSales.length);
    const paginatedData = sortedSales.slice(startIndex, endIndex);

    productTbody.innerHTML = paginatedData.map(sale => {
        const saleDate = new Date(sale.timestamp);
        const time = saleDate.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
        const typeText = sale.saleType === 'member' ? '会员' : sale.saleType === 'gift' ? '赠品' : sale.saleType === 'refund' ? '退款' : sale.saleType === 'member_cancel' ? '退会员' : sale.saleType === 'expense' ? '支出' : '非会员';
        const typeClass = sale.saleType === 'member' ? 'type-member' : sale.saleType === 'gift' ? 'type-gift' : sale.saleType === 'refund' || sale.saleType === 'member_cancel' ? 'type-refund' : sale.saleType === 'expense' ? 'type-expense' : 'type-nonmember';
        
        let paymentText = '';
        if (sale.paymentMethod === 'combination' && sale.paymentDetails && sale.paymentDetails.length > 0) {
            const filteredPayments = sale.paymentDetails.filter(p => p.method !== 'balance');
            if (filteredPayments.length > 0) {
                paymentText = filteredPayments.map(p => `${getPaymentMethodText(p.method)}: ${p.amount.toFixed(2)}元`).join(' + ');
            } else {
                paymentText = '余额支付';
            }
        } else if (sale.paymentMethod !== 'balance') {
            paymentText = getPaymentMethodText(sale.paymentMethod);
        } else {
            paymentText = '余额支付';
        }

        return `
            <tr>
                <td>${time}</td>
                <td>${sale.productName}</td>
                <td style="color: ${sale.saleType === 'refund' || sale.saleType === 'member_cancel' || sale.saleType === 'expense' ? '#e74c3c' : 'inherit'};">${sale.productPrice.toFixed(2)} 元</td>
                <td><span class="${typeClass}">${typeText}</span></td>
                <td>${paymentText}</td>
            </tr>
        `;
    }).join('');

    // 渲染分页控件
    renderMonthlyProductPagination(totalPages);
}

// 渲染月度商品销售分页控件
function renderMonthlyProductPagination(totalPages) {
    const pagination = document.getElementById('monthlyProductPagination');

    if (totalPages <= 1) {
        pagination.innerHTML = '';
        return;
    }

    let paginationHTML = `<button class="btn btn-sm" onclick="changeMonthlyProductPage(${currentMonthlyProductPage - 1})" ${currentMonthlyProductPage === 1 ? 'disabled' : ''}>&laquo; 上一页</button>`;

    for (let i = 1; i <= totalPages; i++) {
        if (i === currentMonthlyProductPage) {
            paginationHTML += `<button class="btn btn-sm btn-primary" onclick="changeMonthlyProductPage(${i})">${i}</button>`;
        } else {
            paginationHTML += `<button class="btn btn-sm" onclick="changeMonthlyProductPage(${i})">${i}</button>`;
        }
    }

    paginationHTML += `<button class="btn btn-sm" onclick="changeMonthlyProductPage(${currentMonthlyProductPage + 1})" ${currentMonthlyProductPage === totalPages ? 'disabled' : ''}>下一页 &raquo;</button>`;

    pagination.innerHTML = paginationHTML;
}

// 切换月度商品销售页码
function changeMonthlyProductPage(page) {
    currentMonthlyProductPage = page;
    const monthSelect = document.getElementById('monthSelect');
    if (monthSelect.value) {
        const stats = getMonthlyStats(monthSelect.value);
        renderMonthlyProductSales(stats.productSales);
    }
}

// 渲染月度会员使用明细（带分页）
function renderMonthlyMemberUsage(memberUsage) {
    const memberTbody = document.getElementById('monthlyMemberTable');
    const pagination = document.getElementById('monthlyMemberPagination');

    if (!memberUsage || memberUsage.length === 0) {
        memberTbody.innerHTML = '<tr><td colspan="4" style="text-align:center;color:#888;">暂无会员使用记录</td></tr>';
        pagination.innerHTML = '';
        return;
    }

    // 按商品消费金额排序
    const sortedUsage = [...memberUsage].sort((a, b) => (b.productAmount || 0) - (a.productAmount || 0));

    // 分页计算
    const totalPages = Math.ceil(sortedUsage.length / pageSize);
    const startIndex = (currentMonthlyMemberPage - 1) * pageSize;
    const endIndex = Math.min(startIndex + pageSize, sortedUsage.length);
    const paginatedData = sortedUsage.slice(startIndex, endIndex);

    memberTbody.innerHTML = paginatedData.map(item => `
        <tr>
            <td>${item.memberName}</td>
            <td>${item.memberPhone}</td>
            <td>${item.usageCount} 次</td>
            <td>${(item.productAmount || 0).toFixed(2)} 元</td>
        </tr>
    `).join('');

    // 渲染分页控件
    renderMonthlyMemberPagination(totalPages);
}

// 渲染月度会员使用分页控件
function renderMonthlyMemberPagination(totalPages) {
    const pagination = document.getElementById('monthlyMemberPagination');

    if (totalPages <= 1) {
        pagination.innerHTML = '';
        return;
    }

    let paginationHTML = `<button class="btn btn-sm" onclick="changeMonthlyMemberPage(${currentMonthlyMemberPage - 1})" ${currentMonthlyMemberPage === 1 ? 'disabled' : ''}>&laquo; 上一页</button>`;

    for (let i = 1; i <= totalPages; i++) {
        if (i === currentMonthlyMemberPage) {
            paginationHTML += `<button class="btn btn-sm btn-primary" onclick="changeMonthlyMemberPage(${i})">${i}</button>`;
        } else {
            paginationHTML += `<button class="btn btn-sm" onclick="changeMonthlyMemberPage(${i})">${i}</button>`;
        }
    }

    paginationHTML += `<button class="btn btn-sm" onclick="changeMonthlyMemberPage(${currentMonthlyMemberPage + 1})" ${currentMonthlyMemberPage === totalPages ? 'disabled' : ''}>下一页 &raquo;</button>`;

    pagination.innerHTML = paginationHTML;
}

// 切换月度会员使用页码
function changeMonthlyMemberPage(page) {
    currentMonthlyMemberPage = page;
    const monthSelect = document.getElementById('monthSelect');
    if (monthSelect.value) {
        const stats = getMonthlyStats(monthSelect.value);
        renderMonthlyMemberUsage(stats.memberUsage);
    }
}

// 获取支付方式文本
function getPaymentMethodText(paymentMethod) {
    const paymentMethods = {
        'wechat': '微信',
        'alipay': '支付宝',
        'cash': '现金',
        'combination': '组合支付',
        'balance': '余额',
        'gift': '赠品'
    };
    return paymentMethods[paymentMethod] || '微信';
}

// 支付方式变化处理
function onPaymentMethodChange() {
    const selectedPaymentMethod = document.querySelector('input[name="paymentMethod"]:checked').value;
    const combinationPaymentRow = document.getElementById('combinationPaymentRow');
    const paymentAmountsRow = document.getElementById('paymentAmountsRow');

    if (selectedPaymentMethod === 'combination') {
        // 显示组合支付选项
        combinationPaymentRow.style.display = 'flex';
        // 隐藏金额输入框，直到选择了组合支付方式
        paymentAmountsRow.style.display = 'none';
    } else {
        // 隐藏组合支付选项和金额输入框
        combinationPaymentRow.style.display = 'none';
        paymentAmountsRow.style.display = 'none';

        // 清空组合支付的选择
        document.querySelectorAll('input[name="combinationPayment"]').forEach(checkbox => {
            checkbox.checked = false;
        });

        // 清空金额输入框
        document.getElementById('wechatAmount').value = '';
        document.getElementById('alipayAmount').value = '';
        document.getElementById('cashAmount').value = '';
    }
}

// 组合支付方式变化处理
function onCombinationPaymentChange() {
    const checkboxes = document.querySelectorAll('input[name="combinationPayment"]:checked');
    const paymentAmountsRow = document.getElementById('paymentAmountsRow');

    // 检查是否选择了至少一个组合支付方式
    if (checkboxes.length > 0) {
        // 显示金额输入框
        paymentAmountsRow.style.display = 'flex';

        // 显示已选择的支付方式对应的金额输入框
        checkboxes.forEach(checkbox => {
            const value = checkbox.value;
            const amountInput = document.getElementById(value + 'Amount');
            if (amountInput) {
                amountInput.style.display = 'block';
            }
        });

        // 隐藏未选择的支付方式对应的金额输入框
        document.querySelectorAll('input[name="combinationPayment"]').forEach(checkbox => {
            if (!checkbox.checked) {
                const value = checkbox.value;
                const amountInput = document.getElementById(value + 'Amount');
                if (amountInput) {
                    amountInput.style.display = 'none';
                    amountInput.value = '';
                }
            }
        });
    } else {
        // 没有选择任何组合支付方式，隐藏金额输入框
        paymentAmountsRow.style.display = 'none';
    }
}

// 更新支付金额
function updatePaymentAmounts() {
    const productPrice = parseFloat(document.getElementById('salesProductPrice').value) || 0;

    // 如果不是组合支付模式，不需要更新组合支付金额
    const selectedPaymentMethod = document.querySelector('input[name="paymentMethod"]:checked').value;
    if (selectedPaymentMethod !== 'combination') {
        return;
    }

    // 如果是组合支付模式，可以根据需要实现自动分配金额逻辑
    // 这里暂时保持手动输入，不自动分配
}

// 验证支付金额
function validatePaymentAmounts() {
    const productPrice = parseFloat(document.getElementById('salesProductPrice').value) || 0;
    const wechatAmount = parseFloat(document.getElementById('wechatAmount').value) || 0;
    const alipayAmount = parseFloat(document.getElementById('alipayAmount').value) || 0;
    const cashAmount = parseFloat(document.getElementById('cashAmount').value) || 0;

    const totalPayment = wechatAmount + alipayAmount + cashAmount;

    // 如果总支付金额不等于商品价格，显示提示
    if (totalPayment > 0 && Math.abs(totalPayment - productPrice) > 0.01) {
        // 可以在这里添加提示信息
    }
}

// 显示无数据状态
function showNoMonthlyData() {
    document.getElementById('monthlyStatsContent').style.display = 'none';
    document.getElementById('noMonthlyData').style.display = 'block';
}

// 导出月度统计
function exportMonthlyStatistics() {
    const monthSelect = document.getElementById('monthSelect');
    const selectedMonth = monthSelect.value;

    if (!selectedMonth) {
        alert('请先选择月份');
        return;
    }

    const stats = getMonthlyStats(selectedMonth);
    if (!stats) {
        alert('暂无该月份的统计数据');
        return;
    }

    // 准备导出数据
    const exportData = {
        '汇总信息': [{
            '月份': formatYearMonth(selectedMonth),
            '总销售额': stats.totalSales.toFixed(2),
            '总销售数量': stats.totalQuantity,
            '商品消费总额': (stats.totalProductConsumption || 0).toFixed(2),
            '会员费扣除总额': stats.totalMemberConsumption.toFixed(2),
            '活跃会员数': stats.activeMemberCount
        }],
        '商品销售明细': stats.productSales.map(item => ({
            '商品编号': item.productCode,
            '商品名称': item.productName,
            '商品分类': item.productCategory || '-',
            '尺码号': item.productSize || '-',
            '销售数量': item.quantity,
            '销售总额': item.totalAmount.toFixed(2)
        })),
        '会员使用明细': stats.memberUsage.map(item => ({
            '会员姓名': item.memberName,
            '联系电话': item.memberPhone,
            '使用次数': item.usageCount,
            '商品消费总额': (item.productAmount || 0).toFixed(2),
            '会员费扣除': (item.useAmount || 0).toFixed(2)
        }))
    };

    // 创建工作簿
    const wb = XLSX.utils.book_new();

    // 添加汇总信息表
    const summaryWs = XLSX.utils.json_to_sheet(exportData['汇总信息']);
    XLSX.utils.book_append_sheet(wb, summaryWs, '汇总信息');

    // 添加商品销售明细表
    if (exportData['商品销售明细'].length > 0) {
        const productWs = XLSX.utils.json_to_sheet(exportData['商品销售明细']);
        XLSX.utils.book_append_sheet(wb, productWs, '商品销售明细');
    }

    // 添加会员使用明细表
    if (exportData['会员使用明细'].length > 0) {
        const memberWs = XLSX.utils.json_to_sheet(exportData['会员使用明细']);
        XLSX.utils.book_append_sheet(wb, memberWs, '会员使用明细');
    }

    const fileName = `月度统计_${selectedMonth}.xlsx`;
    XLSX.writeFile(wb, fileName);
}

// 支付方式选择弹窗逻辑
let currentProductPrice = 0;

// 打开支付弹窗
function openPaymentModal() {
    const productPrice = parseFloat(document.getElementById('salesProductPrice').value);

    if (isNaN(productPrice) || productPrice <= 0) {
        alert('请输入有效的收入金额');
        return;
    }

    // 重置弹窗状态
    document.querySelector('input[name="modalPaymentMethod"][value="wechat"]').checked = true;
    document.querySelectorAll('input[name="modalCombinationPayment"]').forEach(checkbox => {
        checkbox.checked = false;
    });
    document.getElementById('modalWechatAmount').value = '';
    document.getElementById('modalAlipayAmount').value = '';
    document.getElementById('modalCashAmount').value = '';

    // 同步商品价格到弹窗
    document.getElementById('modalProductPrice').value = productPrice;

    // 隐藏组合支付相关内容
    document.getElementById('modalCombinationPayment').style.display = 'none';
    document.getElementById('modalPaymentAmounts').style.display = 'none';

    // 重置支付金额输入框的显示状态
    const paymentAmounts = document.getElementById('modalPaymentAmounts').querySelectorAll('.payment-amount-item');
    paymentAmounts.forEach(item => {
        item.style.display = 'flex';
    });

    // 显示弹窗
    document.getElementById('paymentModal').style.display = 'flex';
}

// 关闭支付弹窗
function closePaymentModal() {
    document.getElementById('paymentModal').style.display = 'none';
}

// 同步商品价格到表单
function syncProductPrice() {
    const modalPrice = document.getElementById('modalProductPrice').value;
    document.getElementById('salesProductPrice').value = modalPrice;
}

// 弹窗中支付方式变化处理
function onModalPaymentMethodChange() {
    const selectedPaymentMethod = document.querySelector('input[name="modalPaymentMethod"]:checked').value;
    const modalCombinationPayment = document.getElementById('modalCombinationPayment');
    const modalPaymentAmounts = document.getElementById('modalPaymentAmounts');

    if (selectedPaymentMethod === 'combination') {
        modalCombinationPayment.style.display = 'block';
        modalPaymentAmounts.style.display = 'none';
    } else {
        modalCombinationPayment.style.display = 'none';
        modalPaymentAmounts.style.display = 'none';
    }
}

// 弹窗中组合支付方式变化处理
function onModalCombinationPaymentChange() {
    const checkboxes = document.querySelectorAll('input[name="modalCombinationPayment"]:checked');
    const modalPaymentAmounts = document.getElementById('modalPaymentAmounts');
    const paymentAmounts = modalPaymentAmounts.querySelectorAll('.payment-amount-item');

    if (checkboxes.length > 0) {
        modalPaymentAmounts.style.display = 'block';

        // 隐藏所有支付金额输入框
        paymentAmounts.forEach(item => {
            item.style.display = 'none';
        });

        // 显示选中的支付方式对应的输入框
        checkboxes.forEach(checkbox => {
            const value = checkbox.value;
            const amountItem = modalPaymentAmounts.querySelector(`#modal${value.charAt(0).toUpperCase() + value.slice(1)}Amount`).parentElement;
            if (amountItem) {
                amountItem.style.display = 'flex';
            }
        });
    } else {
        modalPaymentAmounts.style.display = 'none';
    }
}

// 确认支付
function confirmPayment() {
    const productPrice = parseFloat(document.getElementById('modalProductPrice').value);

    // 验证收入金额
    if (isNaN(productPrice) || productPrice <= 0) {
        alert('请输入有效的收入金额');
        return;
    }

    // 获取支付方式
    const selectedPaymentMethod = document.querySelector('input[name="modalPaymentMethod"]:checked').value;

    // 处理支付方式
    let paymentDetails = [];

    if (selectedPaymentMethod === 'combination') {
        // 组合支付
        const combinationCheckboxes = document.querySelectorAll('input[name="modalCombinationPayment"]:checked');
        const selectedCombinationMethods = Array.from(combinationCheckboxes).map(cb => cb.value);

        if (selectedCombinationMethods.length === 0) {
            alert('请选择至少一种组合支付方式');
            return;
        }

        let totalPayment = 0;

        // 构建支付详情并计算总金额
        selectedCombinationMethods.forEach(method => {
            const amountInput = document.getElementById(`modal${method.charAt(0).toUpperCase() + method.slice(1)}Amount`);
            const amount = parseFloat(amountInput.value) || 0;
            if (amount > 0) {
                paymentDetails.push({ method: method, amount: amount });
                totalPayment += amount;
            }
        });

        // 验证总支付金额是否等于收入金额
        if (Math.abs(totalPayment - productPrice) > 0.01) {
            alert(`支付金额总和(${totalPayment.toFixed(2)}元)与收入金额(${productPrice.toFixed(2)}元)不符，请检查！`);
            return;
        }

        // 验证是否至少有一种支付方式有金额
        if (paymentDetails.length === 0) {
            alert('请为至少一种支付方式输入金额');
            return;
        }
    } else {
        // 单一支付方式
        paymentDetails.push({ method: selectedPaymentMethod, amount: productPrice });
    }

    // 更新收入金额输入框
    document.getElementById('salesProductPrice').value = '';

    // 记录到月度统计（单次收入）
    recordProductSaleToMonthlyStats('INCOME', '单次收入', '其他', '', productPrice);
    recordProductSaleToDaily('INCOME', '单次收入', '其他', '', productPrice, 'nonmember', paymentDetails);

    // 显示支付方式信息
    let paymentInfo = '';
    if (paymentDetails.length > 1) {
        paymentInfo = paymentDetails.map(p => `${getPaymentMethodText(p.method)}: ${p.amount.toFixed(2)}元`).join(' + ');
    } else {
        paymentInfo = getPaymentMethodText(paymentDetails[0].method);
    }

    alert(`收入记录成功！\n收入金额：${productPrice.toFixed(2)}元\n支付方式：${paymentInfo}`);

    // 关闭弹窗
    closePaymentModal();
}

// 导入会员列表
function importMembers() {
    document.getElementById('excelFile').value = '';
    document.getElementById('importModal').classList.add('show');
}

function closeImportModal() {
    document.getElementById('importModal').classList.remove('show');
}

function confirmImport() {
    const fileInput = document.getElementById('excelFile');
    const file = fileInput.files[0];

    if (!file) {
        alert('请选择Excel文件');
        return;
    }

    const reader = new FileReader();
    reader.onload = function (e) {
        const data = new Uint8Array(e.target.result);
        const workbook = XLSX.read(data, { type: 'array' });

        const firstSheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheetName];
        const jsonData = XLSX.utils.sheet_to_json(worksheet);

        if (jsonData.length === 0) {
            alert('Excel文件为空');
            return;
        }

        const members = loadMembers();
        let successCount = 0;
        let errorCount = 0;
        const errorMessages = [];

        jsonData.forEach((row, index) => {
            const name = (row['姓名'] || row['name'] || row['Name'] || '').toString().trim();
            const phone = (row['电话'] || row['phone'] || row['Phone'] || '').toString().trim();
            const birthday = (row['生日'] || row['birthday'] || row['Birthday'] || '').toString().trim();
            const count = parseInt(row['次数'] || row['count'] || row['Count'] || '0');

            if (!name || !phone) {
                errorCount++;
                errorMessages.push(`第${index + 2}行：姓名或电话为空`);
                return;
            }

            const memberCount = isNaN(count) || count < 0 ? 0 : count;

            const newMember = {
                id: Date.now() + Math.random(),
                name: name,
                phone: phone,
                birthday: formatBirthday(birthday),
                amount: memberCount,
                status: memberCount > 0 ? 'active' : 'inactive',
                history: []
            };

            members.push(newMember);
            successCount++;
        });

        saveMembers(members);
        renderMembers();
        
        let message = `导入完成！\n成功：${successCount}个\n失败：${errorCount}个`;
        if (errorMessages.length > 0 && errorMessages.length <= 10) {
            message += '\n\n失败详情：\n' + errorMessages.join('\n');
        } else if (errorMessages.length > 10) {
            message += '\n\n失败详情（前10条）：\n' + errorMessages.slice(0, 10).join('\n');
        }
        
        alert(message);
        closeImportModal();
    };

    reader.onerror = function () {
        alert('文件读取失败');
    };

    reader.readAsArrayBuffer(file);
}

function formatBirthday(birthday) {
    if (!birthday || birthday.length !== 8) return '';
    const year = birthday.substring(0, 4);
    const month = birthday.substring(4, 6);
    const day = birthday.substring(6, 8);
    return `${year}-${month}-${day}`;
}

// 导出会员列表
function exportMembers() {
    const members = loadMembers();

    if (members.length === 0) {
        alert('暂无会员数据可导出');
        return;
    }

    const exportData = members.map(member => ({
        '姓名': member.name,
        '电话': member.phone,
        '生日': member.birthday || '',
        '剩余次数': member.amount,
        '状态': member.status === 'active' ? '有效' : '已失效'
    }));

    const ws = XLSX.utils.json_to_sheet(exportData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, '会员列表');

    const fileName = `会员列表_${new Date().toLocaleDateString().replace(/\//g, '-')}.xlsx`;
    XLSX.writeFile(wb, fileName);
}

// 导入商品
function importProducts() {
    document.getElementById('productExcelFile').value = '';
    document.getElementById('importProductModal').classList.add('show');
}

// 导出商品
function exportProducts() {
    const products = loadProducts();

    if (products.length === 0) {
        alert('暂无商品数据可导出');
        return;
    }

    const exportData = products.map(product => ({
        '商品编号': product.code,
        '商品名称': product.name,
        '商品分类': product.category || '',
        '尺码号': product.size || '',
        '商品价格': product.price,
        '商品数量': product.quantity || 0
    }));

    const ws = XLSX.utils.json_to_sheet(exportData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, '商品列表');

    const fileName = `商品列表_${new Date().toLocaleDateString().replace(/\//g, '-')}.xlsx`;
    XLSX.writeFile(wb, fileName);
}

function closeImportProductModal() {
    document.getElementById('importProductModal').classList.remove('show');
}

function confirmImportProducts() {
    const fileInput = document.getElementById('productExcelFile');
    const file = fileInput.files[0];

    if (!file) {
        alert('请选择Excel文件');
        return;
    }

    const reader = new FileReader();
    reader.onload = function (e) {
        const data = new Uint8Array(e.target.result);
        const workbook = XLSX.read(data, { type: 'array' });

        const firstSheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheetName];
        const jsonData = XLSX.utils.sheet_to_json(worksheet);

        if (jsonData.length === 0) {
            alert('Excel文件为空');
            return;
        }

        const importedProducts = [];
        let successCount = 0;
        let errorCount = 0;

        jsonData.forEach((row, index) => {
            const code = (row['商品编号'] || row['code'] || row['Code'] || '').toString().trim();
            const name = (row['商品名称'] || row['name'] || row['Name'] || '').toString().trim();
            const category = (row['商品分类'] || row['category'] || row['Category'] || '').toString().trim();
            const size = (row['尺码号'] || row['size'] || row['Size'] || '').toString().trim();
            const price = parseFloat(row['商品价格'] || row['price'] || row['Price'] || 0);
            const quantity = parseInt(row['商品数量'] || row['quantity'] || row['Quantity'] || 1);

            if (!code || !name) {
                errorCount++;
                return;
            }

            // 直接使用Excel表格中的商品分类，不再进行验证
            importedProducts.push({
                code: code,
                name: name,
                category: category || '未分类',
                size: size,
                price: isNaN(price) ? 0 : price,
                quantity: quantity || 1
            });
            successCount++;
        });

        if (importedProducts.length > 0) {
            const existingProducts = loadProducts();
            console.log('导入前商品数量:', existingProducts.length);
            console.log('导入商品数量:', importedProducts.length);
            console.log('导入商品详情:', importedProducts);

            // 检查是否已有相同商品（商品编号、商品名称、商品分类、尺码号、商品价格都相同），如果有则累积数量
            importedProducts.forEach(imported => {
                const existing = existingProducts.find(p => 
                    p.code === imported.code && 
                    p.name === imported.name && 
                    p.category === imported.category && 
                    p.size === imported.size &&
                    p.price === imported.price
                );

                if (existing) {
                    // 如果存在相同商品，增加导入的数量
                    existing.quantity = (existing.quantity || 1) + (imported.quantity || 1);
                } else {
                    // 如果不存在，添加新商品，使用导入的数量
                    existingProducts.push({
                        id: Date.now() + Math.random() * 1000000,
                        code: imported.code,
                        name: imported.name,
                        category: imported.category,
                        size: imported.size,
                        price: imported.price,
                        quantity: imported.quantity || 1
                    });
                }
            });

            console.log('保存后商品数量:', existingProducts.length);

            saveProducts(existingProducts);

            // 验证保存是否成功
            const savedProducts = loadProducts();
            console.log('验证保存的商品数量:', savedProducts.length);
            console.log('验证保存的商品详情:', savedProducts);

            // 重置分类和搜索条件，确保导入的商品能够显示
            currentProductCategory = 'all';
            currentProductPage = 1;
            document.getElementById('productSearchInput').value = '';

            console.log('准备渲染商品，当前分类:', currentProductCategory);
            renderProducts();
        } else {
            console.log('没有商品需要导入');
        }

        alert(`导入完成！成功：${successCount}个，失败：${errorCount}个`);
        closeImportProductModal();
    };

    reader.onerror = function () {
        alert('文件读取失败');
    };

    reader.readAsArrayBuffer(file);
}

// 页面加载时初始化
window.onload = function () {
    // 初始化商品分类
    loadCategories();
    renderAllCategoryDropdowns();
    renderProductCategoryTabs();
    
    renderMembers();
    renderProducts();
};