import { LightningElement } from 'lwc';
import { NavigationMixin } from "lightning/navigation";

export default class ButtonBasic extends NavigationMixin(LightningElement){
    clickedButtonLabel;

    handleLogin(event) {
        const pageref = {
            type: 'standard__webPage',
            attributes: {
                url: 'https://resourceful-shark-lloy9r-dev-ed.trailblaze.my.site.com/ecmrce/s/login/'
            }
        };
    }

     handleSignin(event) {
        const pageref = {
            type: 'standard__webPage',
            attributes: {
                url: 'https://resourceful-shark-lloy9r-dev-ed.trailblaze.my.site.com/ecmrce/s/sign-in-page-/'
            }
        };
        this[NavigationMixin.Navigate](pageref);
    }
       
    
}