import axios from 'axios'
import { useAppStore } from '/stores/AppStore.js'
import { apiFormNew2, apiFormUsed, blackList } from "@/constants/";
import { useNuxtApp } from '#imports'
axios.defaults.withCredentials = true

export default function postForm(data, appType, car, category) {
  const appStore = useAppStore()

  const ip = useCookie('ip')
  ip.value = appStore.ip

  const domain = useCookie('domain')
  domain.value = window.location.hostname

  const formData = Object.keys(data).reduce((acc, key) => {
    if (key === 'name' || key === 'phone' || key === 'app') {
      acc[key] = data[key];
    } else {
      acc.comment[key] = data[key];
    }
    return acc;
  }, { comment: {} });

  let clearPhone = formData.phone.replaceAll(' ', '').replaceAll('+', '').replaceAll('(', '').replaceAll(')', '').replaceAll('-', '');

  let comment = ref('');

  if (formData.comment?.credit) {
    comment.value = `Первоначальный взнос: ${formData.comment.credit.RangePercent} %. Срок: ${formData.comment.credit.RangeTime == 0 ? '6 мес' : `${formData.comment.credit.RangeTime} лет`}`
  } else {
    comment.value = Object.values(formData.comment).some(value => value)
      ? Object.keys(formData.comment)
        .filter(key => formData.comment[key])
        .map(key => `${formData.comment[key]}`)
        .join(', ')
      : '';
  }

  console.log({
    category: category,
    car: car,
    appType: appType,
    formData: formData,
    comment: comment.value
  })

  appStore.formLoading = true

  if (blackList.some(blackListed => clearPhone.startsWith(blackListed)) || formData.app?.length > 0) {
    navigateTo('/thank');
    appStore.formLoading = false
  } else {
    // Проверяем, был ли уже сегодня заявка с этого IP
    const today = new Date().toISOString().split('T')[0]; // Получаем текущую дату в формате YYYY-MM-DD
    const ipKey = `submission_${appStore.ip}_${today}`;
    
    // Проверяем в localStorage
    const submissionCount = parseInt(localStorage.getItem(ipKey) || '0');
    const hasSubmittedToday = submissionCount > 0;
    
    // Если уже была заявка сегодня - это дубль
    if (hasSubmittedToday) {
      // Сохраняем информацию о дублирующей заявке
      const newCount = submissionCount + 1;
      localStorage.setItem(ipKey, newCount.toString());
      
      // Определяем, какой API использовать
      const apiUrl = newCount <= 3 ? apiFormNew2 : apiFormUsed;
      const isLimitExceeded = newCount > 3;
      
      const { $ym } = useNuxtApp()
      $ym('reachGoal', 'success-auto-kuzbass')
      
      axios.post(apiUrl, {
        phone_number: clearPhone,
        full_name: formData.name ? formData.name : null,
        comment: comment.value ? comment.value : null,

        car_id: car ? car.id : null,
        brand: car ? car.brand : null,
        model: car ? car.model : null,
        price: car ? (car.min_price ?? car.price  - car.sale ?? null) : null,

        send_form: 1,
        send_page: window.location.origin + window.location.pathname,
        source: `https://auto-kuzbass.ru/`, // обязательно должен быть / на конце url

        referrer: window.location.origin + window.location.pathname + (appStore.reffer ? appStore.reffer : ''),
        entry: appStore.entry ? appStore.entry : null,
        ip: appStore.ip,
        dealer_id: 323,

        application_type_id: appType,
        is_duplicate: true, // Добавляем флаг дубликата
        is_limit_exceeded: isLimitExceeded,
      }, {
        headers: {
          'Content-Type': 'multipart/form-data',
          'Domain': `https://auto-kuzbass.ru`,
        },
        withCredentials: true
      })
        .then(res => {
          appStore.orderId = res.data
          car ? yandexEcommercePurchase(appStore.orderId, car) : null;
          appStore.formLoading = false;
          // Редирект на страницу для дублей
          navigateTo('/thank'); // Страница для повторных заявок
        })
        .catch(err => {
          appStore.formLoading = false
          console.log('неудача')
          console.log(err)
          navigateTo('/thank'); // Даже при ошибке редиректим на страницу для дублей
        })
        .finally(() => {
          appStore.formLoading = false
        })
    } else {
      // Первая заявка сегодня
      localStorage.setItem(ipKey, '1');
      
      const { $ym } = useNuxtApp()
      $ym('reachGoal', 'success-auto-kuzbass')
      
      axios.post(apiFormNew2, {
        phone_number: clearPhone,
        full_name: formData.name ? formData.name : null,
        comment: comment.value ? comment.value : null,

        car_id: car ? car.id : null,
        brand: car ? car.brand : null,
        model: car ? car.model : null,
        price: car ? (car.min_price ?? car.price - car.sale ?? null) : null,

        send_form: 1,
        send_page: window.location.origin + window.location.pathname,
        source: `https://auto-kuzbass.ru/`, // обязательно должен быть / на конце url

        referrer: window.location.origin + window.location.pathname + (appStore.reffer ? appStore.reffer : ''),
        entry: appStore.entry ? appStore.entry : null,
        ip: appStore.ip,
        dealer_id: 323,

        application_type_id: appType,
        is_duplicate: false, // Добавляем флаг первой заявки
        is_limit_exceeded: false,
      }, {
        headers: {
          'Content-Type': 'multipart/form-data',
          'Domain': `https://auto-kuzbass.ru`,
        },
        withCredentials: true
      })
        .then(res => {
          appStore.orderId = res.data
          car ? yandexEcommercePurchase(appStore.orderId, car) : null;
          appStore.formLoading = false;
          // Редирект на страницу для первых заявок
          navigateTo('/success-auto-kuzbass'); // Страница для первых заявок
        })
        .catch(err => {
          appStore.formLoading = false
          console.log('неудача')
          console.log(err)
          navigateTo('/success-auto-kuzbass'); // Даже при ошибке редиректим на страницу для первых заявок
        })
        .finally(() => {
          appStore.formLoading = false
        })
    }
  }
}

